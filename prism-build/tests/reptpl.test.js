// Release 5.1 lane 5.1/L2 — report templates v2 (docs/V5X-PLAN.md §5.1-3 C51-4, §5.1-4; fixture _v5x-51-shapes.js INTEGRITY). Every test
// loads the app with hostPatches:['v51-tpl'] (the integrator applies it with --apply). On the Wave-0 base WTS_reportTpl is a stub and the
// patch has no edits, so every test fails there.
//
//   RT1  v1 byte identity: a v1 template saves to the same stored bytes as the unpatched 5.0 host (no v, no pageDefault); v2-only fields dropped
//   RT2  v2 round trip: v / scope / route / layout / charts / blocks kept; unknown fields and bad values dropped
//   RT3  blocks include / exclude: applyBlocks unit cases; the job report (HTML) and the job model keep only the chosen blocks of a page
//   RT4  page template: the page's default template filters the page PDF (popup path) and the .docx page export
//   RT5  wellintegrity: in RT_BUILTIN, fixture order F7 + the 5.2 integrity section (XR-1), name / title / builtin; the wellperf include list = the 5.0 card titles (LABEL at run time)
//   RT6  all / daily / final and the ten page models keep their 5.0 pins with the patch (report-snapshots RS1 / RS2)
//   RT7  pageDefault travels in the project payload and survives _rtSave (a later template save)
//   RT8  no pageDefault → the same stored bytes as 5.0 after setDefault / save / remove; a stale pageDefault id is dropped on load
//   RT9  wellintegrity can be the Quick Report default (and survives a reload); _jobReportParts / jobModel keep it (never 'utmp')
//   RT10 device library: ≤ 30, refused beyond, listed after the project templates with lib:true, not in the project payload
//   RT11 sanitisers reject bad routes / ids / titles; ≤ 40 block titles of ≤ 120 characters
//   RT12 section type runsnap: RT_TYPES order keeps the 5.0 types last; a template with runsnap renders a deterministic Run snapshot part
//   RT13 picker: .xlsx workbook / Keep on this device / auto-report rows; the editor's block chooser writes a v2 template
'use strict';

const F = require('./_v5x-51-shapes.js');
const SNAP = require('./report-snapshots.test.js');

const WP = 'V51L2';
const OPTS = { hostPatches: ['v51-tpl'] };
const J = (x) => JSON.parse(JSON.stringify(x));
const KEY = 'wts_report_templates';

function oilgas(app) {
  const W = app.win;
  app.hook.nav('oilgas'); app.flush(200);
  W.calcOilGas(); app.flush(50);
  W.WTS_snapshotNow();
  return W.collectPageReport(app.el('pgBody'), { charts: false });
}
const titles = (m) => J(m.inputs.concat(m.results).map((s) => s.title));
const V1 = { id: 'urt1', name: 'Rates', title: 'Rate report', sections: [{ type: 'client' }, { type: 'pages', heading: 'Rates', pages: ['oilgas'], blocks: { include: ['x'] } }], v: 1, foo: 'bar' };

module.exports = [
  {
    name: 'RT1 v1 byte identity: a v1 template stores the same bytes as the unpatched 5.0 host; v2-only fields are dropped',
    wp: WP, opts: OPTS,
    run(app, assert, ctx) {
      const W = app.win;
      assert.ok(W.WTS_reportTpl && !W.WTS_reportTpl.NOT_BUILT, 'WTS_reportTpl built');
      assert.ok(W.WTS_reportTemplates.save(app.toWin(V1)), 'saved');
      const mine = app.storage.getItem(KEY);
      const base = ctx.loadApp({ html: ctx.harness.unpatchedHtml(['v51-tpl'], ctx.mode) });
      try {
        assert.ok(base.win.WTS_reportTemplates.save(base.toWin(V1)), 'saved on the 5.0 host');
        assert.strictEqual(mine, base.storage.getItem(KEY), 'identical stored bytes');
        assert.deepStrictEqual(J(W.WTS_reportTemplates.get('urt1')), J(base.win.WTS_reportTemplates.get('urt1')), 'identical template object');
      } finally { base.dispose && base.dispose(); }
      const t = J(W.WTS_reportTemplates.get('urt1'));
      assert.ok(!('v' in t) && !('foo' in t) && !('blocks' in t.sections[1]), 'v1: no v, no unknown field, no blocks: ' + JSON.stringify(t));
      assert.ok(!/pageDefault/.test(mine), 'no pageDefault written');
    },
  },
  {
    name: 'RT2 v2 round trip: v / scope / route / layout / charts / blocks kept; unknown fields and bad values dropped',
    wp: WP, opts: OPTS,
    run(app, assert) {
      const W = app.win;
      const src = { id: 'urt2', name: 'Page tpl', title: 'Oil and gas', v: 2, scope: 'page', route: 'oilgas', layout: { orientation: 'landscape', repeatHeader: false, extra: 1 }, charts: 'image', bogus: 1,
        sections: [{ type: 'pages', heading: 'Rates', pages: ['oilgas'], blocks: { include: ['Oil rate', ' Oil rate ', 7], exclude: ['Notes'], nope: 1 }, junk: 2 },
          { type: 'allPages', blocks: { include: [] } }, { type: 'client', blocks: { include: ['a'] } }, { type: 'runsnap' }] };
      W.WTS_reportTemplates.save(app.toWin(src));
      const t = J(W.WTS_reportTemplates.get('urt2'));
      assert.deepStrictEqual(t, { id: 'urt2', name: 'Page tpl', title: 'Oil and gas', v: 2, scope: 'page', route: 'oilgas', layout: { orientation: 'landscape', repeatHeader: true }, charts: 'image',
        sections: [{ type: 'pages', heading: 'Rates', pages: ['oilgas'], blocks: { include: ['Oil rate'], exclude: ['Notes'] } }, { type: 'allPages' }, { type: 'client' }, { type: 'runsnap' }] }, 'sanitised v2 template');
      const bad = J(W.WTS_reportTpl.sanitizeExtra(app.toWin({ v: 2, scope: 'page', route: 'Bad Route', layout: { orientation: 'sideways' }, charts: 'svg' }), app.toWin({ id: 'u1' })));
      assert.deepStrictEqual(bad, { id: 'u1', v: 2, layout: { orientation: 'auto', repeatHeader: true } }, 'bad route / orientation / charts dropped');
      // reload: still the same
      const b = app.reload();
      try { assert.deepStrictEqual(J(b.win.WTS_reportTemplates.get('urt2')), t, 'survives a reload'); } finally { b.dispose && b.dispose(); }
    },
  },
  {
    name: 'RT3 blocks: applyBlocks include / exclude (case-insensitive, exact); the job HTML and the job model keep only the chosen blocks',
    wp: WP, opts: OPTS,
    run(app, assert) {
      const W = app.win, T = W.WTS_reportTpl;
      const secs = app.toWin([{ title: 'Inputs A' }, { title: 'Results B' }, { title: 'Notes' }]);
      assert.deepStrictEqual(J(T.applyBlocks(secs, app.toWin({ include: ['results b'] }))).map((s) => s.title), ['Results B'], 'include, case-insensitive');
      assert.deepStrictEqual(J(T.applyBlocks(secs, app.toWin({ exclude: ['Notes'] }))).map((s) => s.title), ['Inputs A', 'Results B'], 'exclude');
      assert.deepStrictEqual(J(T.applyBlocks(secs, app.toWin({ include: ['Results'] }))).map((s) => s.title), [], 'exact match only (no prefix)');
      assert.deepStrictEqual(J(T.applyBlocks(secs, null)).map((s) => s.title), ['Inputs A', 'Results B', 'Notes'], 'no blocks = all');
      const m = oilgas(app), all = titles(m);
      assert.ok(all.length >= 3, 'oilgas has several blocks: ' + all.join(' | '));
      const keep = m.results[0].title, drop = all.filter((x) => x !== keep);
      const tpl = { id: 'urt3', name: 'One block', title: 'One block', v: 2, sections: [{ type: 'pages', heading: 'Rates', pages: ['oilgas'], blocks: { include: [keep] } }] };
      W.WTS_reportTemplates.save(app.toWin(tpl));
      app.hook.nav('home'); app.flush(50);
      const p = W.WTS_reportParts.job({ template: 'urt3' });
      assert.ok(p && p.html.indexOf('<h2>' + keep) !== -1, 'kept block in the HTML');
      drop.forEach((d) => assert.ok(p.html.indexOf('<h2>' + d + '</h2>') === -1, 'dropped block not in the HTML: ' + d));
      const jm = W.WTS_report.jobModel({ template: 'urt3' });
      assert.deepStrictEqual(J(jm.sections).filter((s) => s.page === 'oilgas').map((s) => s.title), [keep], 'job model = the HTML (one block)');
      // exclude variant
      W.WTS_reportTemplates.save(app.toWin(Object.assign({}, tpl, { id: 'urt3b', sections: [{ type: 'pages', heading: 'Rates', pages: ['oilgas'], blocks: { exclude: [keep] } }] })));
      const jm2 = W.WTS_report.jobModel({ template: 'urt3b' });
      assert.deepStrictEqual(J(jm2.sections).filter((s) => s.page === 'oilgas').map((s) => s.title), drop, 'exclude keeps the others in order: ' + JSON.stringify(drop));
      // a v1 template (no blocks) still gives the whole page
      const jm3 = W.WTS_report.jobModel({ template: app.toWin({ id: 'u9', name: 'x', title: 'x', sections: [{ type: 'pages', heading: 'Rates', pages: ['oilgas'] }] }) });
      assert.deepStrictEqual(J(jm3.sections).filter((s) => s.page === 'oilgas').map((s) => s.title), all, 'no blocks = the whole page');
    },
  },
  {
    name: 'RT4 page template: the page default filters the page PDF and the .docx page export; without one the PDF body is unchanged',
    wp: WP, opts: Object.assign({}, OPTS, { blob: 'binary' }),
    async run(app, assert) {
      const W = app.win, T = W.WTS_reportTpl;
      const m = oilgas(app), keep = m.results[0].title, drop = titles(m).filter((x) => x !== keep);
      let got = null;
      W.__reportOverride = (t, body) => { got = body; };
      W.exportPagePDF(); const before = got;
      const cnt = (txt, t) => txt.split('>' + t + '<').length - 1;
      await W.exportPageDOCX(); app.flush(10);
      const dx0 = Buffer.from(app.downloads[app.downloads.length - 1].bytes).toString('utf8');
      assert.ok(drop.every((d) => before.indexOf('<h2>' + d + '</h2>') !== -1), 'no page default: every block');
      W.WTS_reportTemplates.save(app.toWin({ id: 'urt4', name: 'Oil gas page', title: 'Oil gas', v: 2, scope: 'page', route: 'oilgas', sections: [{ type: 'pages', pages: ['oilgas'], blocks: { include: [keep] } }] }));
      assert.ok(T.setPageDefault('oilgas', 'urt4'), 'page default set');
      const pt = J(T.pageTemplate('oilgas'));
      assert.strictEqual(pt.id, 'urt4'); assert.deepStrictEqual(pt.blocks, { include: [keep] });
      assert.strictEqual(T.pageTemplate('aga3'), null, 'no default for another page');
      W.exportPagePDF();
      assert.ok(got.indexOf('<h2>' + keep) !== -1, 'kept block in the PDF');
      drop.forEach((d) => assert.ok(got.indexOf('<h2>' + d + '</h2>') === -1, 'dropped block not in the PDF: ' + d));
      W.__reportOverride = undefined;
      // .docx page export (stored ZIP: the document text is readable in the bytes)
      await W.exportPageDOCX(); app.flush(10);
      const dx = Buffer.from(app.downloads[app.downloads.length - 1].bytes).toString('utf8');
      assert.strictEqual(cnt(dx, keep), cnt(dx0, keep), '.docx keeps the kept block (' + cnt(dx0, keep) + ')');
      drop.forEach((d) => assert.ok(cnt(dx, d) < cnt(dx0, d), '.docx leaves out the dropped block: ' + d + ' (' + cnt(dx0, d) + ' → ' + cnt(dx, d) + ')'));
      assert.ok(T.setPageDefault('oilgas', null), 'cleared');
      assert.strictEqual(T.pageTemplate('oilgas'), null, 'no default any more');
      assert.ok(!/pageDefault/.test(app.storage.getItem(KEY)), 'pageDefault removed when empty');
    },
  },
  {
    name: 'RT5 wellintegrity: pushed into RT_BUILTIN once, fixture order F7, name / title / builtin; the wellperf includes are the 5.0 card titles',
    wp: WP, opts: OPTS,
    run(app, assert) {
      const W = app.win, I = F.INTEGRITY;
      const t = J(W.WTS_reportTemplates.get('wellintegrity'));
      // 5.2/L1 (XR-1, fixture _v5x-52-shapes.js TEMPLATE / W0-C5): F7 + the 'Well integrity' section right after "Annulus pressure limits"
      const T52 = require('./_v5x-52-shapes.js').TEMPLATE, sec = J(I.sections), at = sec.findIndex((s) => s.heading === T52.insertAfterHeading);
      assert.ok(at >= 0, '5.1 anchor section');
      sec.splice(at + 1, 0, J(T52.section));
      assert.deepStrictEqual(t, { id: I.id, name: I.name, title: I.title, builtin: true, sections: sec }, 'F7 template + the 5.2 integrity section');
      assert.strictEqual(W.WTS_rtBuiltin.filter((x) => x.id === 'wellintegrity').length, 1, 'once in RT_BUILTIN');
      W.WTS_reportTpl.ensureBuiltins(); W.WTS_reportTpl.ensureBuiltins();
      assert.strictEqual(W.WTS_rtBuiltin.filter((x) => x.id === 'wellintegrity').length, 1, 'idempotent');
      const L = J(W.WTS_reportTemplates.list()).find((x) => x.id === 'wellintegrity');
      assert.ok(L && L.builtin === true && L.name === 'Well Integrity Check', 'listed as built-in');
      const LAB = W.WTS_wp_integrity && W.WTS_wp_integrity.LABEL;
      assert.ok(typeof LAB === 'string' && LAB.length, 'WTS_wp_integrity.LABEL at run time');
      assert.strictEqual(t.sections[2].blocks.include[1], 'Annulus limits at surface — ' + LAB, 'result box title = the 5.0 card label');
      assert.ok(t.sections.map((s) => s.type).join(',') === T52.sectionTypes, 'section types in order (5.2: one more pages section)');
    },
  },
  {
    name: 'RT6 all / daily / final and the ten page models keep their 5.0 pins with the v51-tpl patch (report-snapshots RS1 / RS2)',
    wp: WP, opts: OPTS,
    run(app, assert) {
      assert.deepStrictEqual(app.hostPatches, ['v51-tpl']);
      assert.ok(app.win.WTS_reportTpl && !app.win.WTS_reportTpl.NOT_BUILT, 'lane built');
      SNAP[0].run(app, assert);
      SNAP[1].run(app, assert);
    },
  },
  {
    name: 'RT7 pageDefault travels in the project payload and survives _rtSave (later template saves, setDefault)',
    wp: WP, opts: OPTS,
    run(app, assert) {
      const W = app.win, T = W.WTS_reportTpl;
      W.WTS_reportTemplates.save(app.toWin({ id: 'urt7', name: 'P', title: 'P', v: 2, scope: 'page', route: 'aga3', sections: [{ type: 'pages', pages: ['aga3'] }] }));
      assert.ok(T.setPageDefault('aga3', 'urt7'));
      W.WTS_reportTemplates.save(app.toWin({ id: 'urt7b', name: 'Q', title: 'Q', sections: [{ type: 'client' }] }));
      W.WTS_reportTemplates.setDefault('urt7b');
      const st = JSON.parse(app.storage.getItem(KEY));
      assert.deepStrictEqual(st.pageDefault, { aga3: 'urt7' }, 'kept through _rtSave');
      assert.strictEqual(st.defaultId, 'urt7b');
      const pl = J(W.WTS_project.payload());
      const s = JSON.stringify(pl);
      assert.ok(s.indexOf('pageDefault') !== -1 && s.indexOf('urt7') !== -1, 'pageDefault in the project payload');
      // a deleted template drops out of pageDefault on the next load / save
      W.WTS_reportTemplates.remove('urt7');
      assert.ok(!/pageDefault/.test(app.storage.getItem(KEY)), 'pageDefault to a removed template is dropped');
    },
  },
  {
    name: 'RT8 no pageDefault: setDefault / save / remove store the same bytes as the 5.0 host; a stale id is dropped on load',
    wp: WP, opts: OPTS,
    run(app, assert, ctx) {
      assert.ok(app.win.WTS_reportTpl && !app.win.WTS_reportTpl.NOT_BUILT && Array.isArray(app.win.WTS_rtBuiltin), 'lane built and the v51-tpl patch applied (identity is checked under it)');
      const seq = (a) => {
        const T = a.win.WTS_reportTemplates;
        T.save(a.toWin({ id: 'ua', name: 'A', title: 'A', sections: [{ type: 'summary' }, { type: 'notes', heading: 'N', text: 'x' }] }));
        T.save(a.toWin({ id: 'ub', name: 'B', title: 'B', sections: [{ type: 'pages', pages: ['aga3', 'oilgas'], detail: 'results' }] }));
        T.setDefault('ub'); T.remove('ua'); T.setDefault('final');
        return a.storage.getItem(KEY);
      };
      const mine = seq(app);
      const base = ctx.loadApp({ html: ctx.harness.unpatchedHtml(['v51-tpl'], ctx.mode) });
      try { assert.strictEqual(mine, seq(base), 'identical bytes to the 5.0 host'); } finally { base.dispose && base.dispose(); }
      // a stored stale / malformed pageDefault is sanitised away on the next save
      app.storage.setItem(KEY, JSON.stringify({ v: 1, defaultId: 'all', templates: [], pageDefault: { aga3: 'unope', 'Bad': 'all', oilgas: 7 } }));
      app.win.WTS_reportTemplates.setDefault('daily');
      assert.strictEqual(app.storage.getItem(KEY), JSON.stringify({ v: 1, defaultId: 'daily', templates: [] }), 'stale pageDefault dropped, 5.0 bytes');
    },
  },
  {
    name: 'RT9 wellintegrity as the Quick Report default (survives a reload); _jobReportParts and jobModel keep its id (never utmp)',
    wp: WP, opts: OPTS,
    run(app, assert) {
      const W = app.win;
      assert.ok(W.WTS_reportTemplates.setDefault('wellintegrity'), 'setDefault');
      assert.strictEqual(W.WTS_reportTemplates.getDefault(), 'wellintegrity');
      const b = app.reload(OPTS);
      try { assert.strictEqual(b.win.WTS_reportTemplates.getDefault(), 'wellintegrity', 'after a reload'); } finally { b.dispose && b.dispose(); }
      const obj = W.WTS_reportTemplates.get('wellintegrity');
      const jm = W.WTS_report.jobModel({ template: obj });
      assert.strictEqual(jm.template.id, 'wellintegrity', 'jobModel keeps the built-in object');
      assert.strictEqual(jm.template.name, 'Well Integrity Check');
      const jm2 = W.WTS_report.jobModel({});
      assert.strictEqual(jm2.template.id, 'wellintegrity', 'the default template is used');
      // with a captured page in it the Quick Report subtitle names the template (built-in, not utmp)
      app.hook.nav('esdhi'); app.flush(200); app.click('wts_esdhi_calc'); app.flush(50); W.WTS_snapshotNow(); app.hook.nav('home'); app.flush(50);
      const p = W.WTS_reportParts.job({ template: obj });
      assert.ok(p, 'esdhi captured → the template has content');
      assert.ok(p.subtitle.indexOf('Well Integrity Check') !== -1, 'subtitle names the template (built-in, not utmp): ' + p.subtitle);
      assert.ok(/<span>\d+<\/span>ESD pilots<\/div>/.test(p.html), 'ESD pilots part');
    },
  },
  {
    name: 'RT10 device library: ≤ 30 (31st refused), listed after the project templates with lib:true, not in the project payload',
    wp: WP, opts: OPTS,
    run(app, assert) {
      const W = app.win, L = W.WTS_reportTpl.library;
      for (let i = 0; i < 30; i++) assert.ok(L.keep(app.toWin({ id: 'ul' + i, name: 'L' + i, title: 'L' + i, sections: [{ type: 'client' }] })).ok, 'kept ' + i);
      const r = J(L.keep(app.toWin({ id: 'ul30', name: 'L30', title: 'L30', sections: [{ type: 'client' }] })));
      assert.strictEqual(r.ok, false); assert.strictEqual(r.code, 'FULL');
      assert.strictEqual(J(L.list()).length, 30, '30 kept');
      assert.strictEqual(J(L.keep(app.toWin({ id: 'all', name: 'x', sections: [] }))).ok, false, 'a built-in id is refused');
      const ids = J(W.WTS_reportTemplates.list()).map((t) => t.id);
      assert.deepStrictEqual(ids.slice(0, 4), ['all', 'daily', 'final', 'wellintegrity']);
      assert.strictEqual(ids.filter((x) => /^ul/.test(x)).length, 30, 'library templates listed');
      const t = J(W.WTS_reportTemplates.get('ul3'));
      assert.ok(t && t.lib === true, 'lib flag');
      const s = JSON.stringify(J(W.WTS_project.payload()));
      assert.ok(s.indexOf('wtspref_report_tpl_lib') === -1 && s.indexOf('"ul3"') === -1, 'library not in the project file');
      assert.ok(app.storage.getItem('wtspref_report_tpl_lib'), 'device key written');
      assert.ok(W.WTS_reportTemplates.setDefault('ul4'), 'a library template can be the Quick Report default');
      assert.strictEqual(W.WTS_reportTemplates.getDefault(), 'ul4', 'kept on the next load');
      assert.ok(L.remove('ul3') && !J(W.WTS_reportTemplates.get('ul3')), 'removed');
    },
  },
  {
    name: 'RT11 sanitisers reject bad routes / ids / titles; ≤ 40 titles of ≤ 120 characters',
    wp: WP, opts: OPTS,
    run(app, assert) {
      const T = app.win.WTS_reportTpl;
      assert.deepStrictEqual(J(T.sanitizePageDefault(app.toWin({ aga3: 'all', Bad: 'all', 'x': 'all', oilgas: 'nope', wellperf: 7, casing: 'u<script>' }), app.toWin(['all', 'urt']))), { aga3: 'all' });
      assert.strictEqual(T.sanitizePageDefault(app.toWin({}), app.toWin(['all'])), null, 'empty → null');
      assert.strictEqual(T.sanitizePageDefault(null, null), null);
      const many = Array.from({ length: 50 }, (_, i) => 'T' + i);
      const b = J(T.sanitizeBlocks(app.toWin({ include: many.concat(['x'.repeat(200), null, '\u0001a']) })));
      assert.strictEqual(b.include.length, 40, '≤ 40 titles');
      const b2 = J(T.sanitizeBlocks(app.toWin({ include: ['y'.repeat(200)] })));
      assert.strictEqual(b2.include[0].length, 120, '≤ 120 characters');
      assert.strictEqual(T.sanitizeBlocks(app.toWin({ include: [], exclude: [3] })), null, 'nothing usable → null');
      const o = J(T.sanitizeSection(app.toWin({ blocks: { include: ['a'] } }), app.toWin({ type: 'pages' }), app.toWin({ v: 1 })));
      assert.ok(!o.blocks, 'v1 template: no blocks');
      assert.strictEqual(J(app.win.WTS_reportTemplates.save(app.toWin({ id: 'bad id', name: 'x', sections: [{ type: 'client' }] }))), null, 'host id rule still applies');
    },
  },
  {
    name: 'RT12 runsnap: RT_TYPES keeps the 5.0 types last; a template with runsnap renders a deterministic Run snapshot part (HTML and job model)',
    wp: WP, opts: OPTS,
    run(app, assert) {
      const W = app.win, keys = Object.keys(W.WTS_reportTemplates.types);
      assert.strictEqual(W.WTS_reportTemplates.types.runsnap, 'Run snapshot');
      assert.deepStrictEqual(keys.slice(-8), ['readings', 'periods', 'uncert', 'objectives', 'samples', 'quality', 'signoff', 'prismExtra'], '5.0 types stay last (report-v5 RV2)');
      assert.strictEqual(J(W.WTS_report.SECTION_TYPES).indexOf('runsnap'), -1, 'not a 5.0 section type');
      oilgas(app); app.hook.nav('home'); app.flush(50);
      W.WTS_reportTemplates.save(app.toWin({ id: 'urt12', name: 'Snap', title: 'Snap', sections: [{ type: 'pages', heading: 'Rates', pages: ['oilgas'] }, { type: 'runsnap' }] }));
      const p = W.WTS_reportParts.job({ template: 'urt12' });
      assert.ok(/<span>\d+<\/span>Run snapshot<\/div>/.test(p.html), 'Run snapshot part in the HTML');
      assert.ok(p.html.indexOf('Hash run') !== -1 && p.html.indexOf('Edit detection only') !== -1, 'hashes and the note');
      const jm = W.WTS_report.jobModel({ template: 'urt12', canonical: true });
      const rs = J(jm.sections).filter((s) => s.type === 'runsnap');
      assert.ok(rs.length >= 1 && rs[0].title === 'Run snapshot', 'runsnap sections in the job model');
      const run = rs[0].items.find((x) => x.label === 'Hash run').value;
      assert.ok(/^[0-9a-f]{64}$/.test(run), 'run hash');
      const f1 = W.WTS_report.fingerprintSync(jm).hex16, f2 = W.WTS_report.fingerprintSync(W.WTS_report.jobModel({ template: 'urt12', canonical: true })).hex16;
      assert.strictEqual(f1, f2, 'job fingerprint is deterministic with a Run snapshot section');
      // the snapshot in the section is the snapshot of the template without it
      const rest = W.WTS_runSnap.build(W.WTS_report.jobModel({ template: app.toWin({ id: 'urt12', name: 'Snap', title: 'Snap', sections: [{ type: 'pages', heading: 'Rates', pages: ['oilgas'] }] }), canonical: true }), { route: 'job' });
      assert.strictEqual(rest.hashes.run, run, 'section run hash = the snapshot of the other sections');
      // Metric + decimal comma: the section is built from the canonical job model, so the run hash is the same
      W.WTS_units.setSystem('metric'); W.WTS_a11y.decimalComma(true); app.flush(100);
      const pm = W.WTS_reportParts.job({ template: 'urt12' });
      const runM = /Hash run[\s\S]*?([0-9a-f]{64})/.exec(pm.html);
      assert.ok(runM && runM[1] === run, 'Metric + 1,5: same run hash in the section');
      assert.strictEqual(W.WTS_units.getSystem(), 'metric', 'the user context is restored');
      W.WTS_a11y.decimalComma(false); W.WTS_units.setSystem('imperial'); app.flush(100);
      // empty template → no section
      const e = W.WTS_runSnap.section(app.toWin({ id: 'ux', sections: [{ type: 'runsnap' }] }));
      assert.strictEqual(e.length, 0, 'nothing else → no section');
    },
  },
  {
    name: 'RT13 picker rows (.xlsx workbook, Keep on this device, Build the report when the run finishes); the block chooser writes a v2 template',
    wp: WP, opts: OPTS,
    run(app, assert) {
      const W = app.win, D = app.document;
      oilgas(app);
      W.WTS_reportTemplates.save(app.toWin({ id: 'urt13', name: 'Mine', title: 'Mine', sections: [{ type: 'pages', heading: 'Rates', pages: ['oilgas'] }] }));
      W.WTS_reportTemplates.openPicker();
      const box = app.el('wts_rt_box');
      assert.ok(box.querySelector('[data-rt="v51xlsx"]'), '.xlsx workbook button');
      assert.ok(box.querySelector('[data-rt="v51auto"][data-route="welldyn"]'), 'auto-report rows');
      // choose the user template, keep it on the device
      const r = Array.from(box.querySelectorAll('input[name="wts_rt_pick"]')).find((x) => x.value === 'urt13');
      r.checked = true; app.change(r, 'urt13');
      app.click(app.el('wts_rt_box').querySelector('[data-rt="v51keep"]'));
      assert.ok(J(W.WTS_reportTpl.library.list()).some((t) => t.id === 'urt13'), 'kept on this device');
      // auto-report tick → the device pref
      const cb = app.el('wts_rt_box').querySelector('[data-rt="v51auto"][data-route="welldyn"]');
      app.click(cb);
      assert.strictEqual(J(W.WTS_runSnap.autoreport.pref()).on.welldyn, true, 'wtspref_autoreport on.welldyn');
      // edit: untick one block → v:2 with include = the others
      app.click(app.el('wts_rt_box').querySelector('[data-rt="edit"]'));
      const ed = app.el('wts_rt_box');
      const boxes = Array.from(ed.querySelectorAll('[data-rt-b="0"]'));
      assert.ok(boxes.length >= 3, 'block chooser lists the captured blocks');
      boxes[0].checked = false;
      app.click(ed.querySelector('[data-rt="save"]'));
      const t = J(W.WTS_reportTemplates.get('urt13'));
      assert.strictEqual(t.v, 2, 'saved as v2');
      assert.deepStrictEqual(t.sections[0].blocks.include, boxes.slice(1).map((b) => b.value), 'include = the ticked blocks');
      W.WTS_reportTemplates.closePicker();
    },
  },
];
