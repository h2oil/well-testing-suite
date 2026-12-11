// Release 5.5 lane 5.5/L3 — "Explain this result" (docs/V5X-PLAN.md §5.5-3 C55-5, 55-D9 / 55-D10, §5.5-5 explain fixtures; fixture _v5x-55-shapes.js
// EXPLAIN_1). The header button comes from v55-host-patch.js E1 / E2, applied IN MEMORY here (loadApp({hostPatches:['v55']})).
//
//   EX1 PRiSM with the demo fit (sample + Analyse): EXPLAIN.headline = st.interp.headline verbatim, every interp action an `action` item and every
//       caution a `caution` item from 'PRiSM interpretation'; X-NUM over all items (every number found in its source text); the button is shown
//       after the fit (window prism:fit-updated listener).
//   EX2 Build-up demo: one `finding` per review finding with its rule id in src and the review's own filled text; a finding whose values fail the
//       review's evidence check shows the withheld template verbatim and no digits (a finding with an unknown evidence ref, and review.check
//       forced to fail); X-NUM.
//       A unit-bearing finding (pressureA) is filled through WTS_buildup.page.fmt: kPa(a) in Metric, psia in Imperial (5.5 review fix).
//   EX3 X-HAS: units → false, also with a Quick Report snapshot of units stored; the button is hidden there and on home; a button-calc page (AGA-3)
//       is hidden until Calculate, then shown by the document wts:autosaved listener; wellkill (results on render) shows it at the sync point.
//   EX4 order and duplicates: items in the fixed order verdict → finding → action → caution → warning → stale → input → method, duplicates (same
//       text) collapsed, at most 40 items, text ≤ 300, a registered provider (queue pattern) is used; a stale status and WTS_state warnings
//       are listed; method badges alone never show the button.
//   EX5 provisional badges: the wellkill rheology method shows "provisional — not verified against a published example" (Methods register); a DFIT
//       label note is a caution.
//   EX6 the dialog: opened by the button, <dialog id="wts_explain_dlg" class="rp-skip" data-rp-nosnap> outside #pgBody, focus inside, Tab wraps
//       (focus trap), Esc closes and gives the focus back to #pgExplainBtn; Copy as text; the page report model and the autosaved page record are
//       unchanged by opening it; a navigation closes it.
//   EX8 the Well Performance provider lists the page's own WTS_wp_check items (WTS_wellperf_page.state().chk, not recomputed); the Test Data
//       Sheet provider lists WTS_state.testlog findings and the Programme & cost warnings / label; Well Dynamics lists the well state.
//   EX7 exactly the four frozen listeners (W0-C4) and no timer; the patch is idempotent and leaves F1 to Help; the iOS safe-area rule is present.
'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const WP = 'V55L3';
const F = require('./_v5x-55-shapes.js');
const DIR = path.join(__dirname, '..');
const P55 = { hostPatches: ['v55'] };
const h16 = (s) => crypto.createHash('sha256').update(s).digest('hex').slice(0, 16);
const J = (o) => JSON.parse(JSON.stringify(o));
const nums = (s) => (String(s).match(/\d+(?:[.,]\d+)*/g) || []);
const norm = (s) => String(s).replace(/\s+/g, ' ');

function X(app, assert) {
  const E = app.win.WTS_explain;
  assert.ok(E && !E.NOT_BUILT && typeof E.build === 'function', 'WTS_explain built (not the Wave-0 stub)');
  return E;
}
function nav(app, r) { app.hook.nav(r); app.flush(200); }
function btnShown(app) { const b = app.el('pgExplainBtn'); return !!(b && !b.hidden); }
function model(app) { const m = app.win.collectPageReport(app.el('pgBody'), { charts: false }); return h16(JSON.stringify({ t: m.title, i: m.inputs, r: m.results, n: m.notes })); }
// X-NUM: every number of every item is in the item's sources (here: the page text, the interpretation, the register rows, the state warnings,
// the review's own filled texts) — the corpus the test reads independently of the panel.
function xnum(assert, ex, corpus) {
  const c = norm(corpus);
  ex.items.forEach((it) => nums(it.text.replace(/…$/, '')).forEach((n) => assert.ok(c.indexOf(n) !== -1, 'X-NUM: "' + n + '" of [' + it.kind + '] ' + it.text.slice(0, 80) + ' is in its source')));
  if (ex.headline) nums(ex.headline).forEach((n) => assert.ok(c.indexOf(n) !== -1, 'X-NUM headline ' + n));
}
function registerCorpus(W) { return W.WTS_methods.list().map((e) => (e.title || e.key) + ' ' + (W.WTS_methods.badge(e.key).label || '')).join(' '); }

async function prismFit(app) {
  const W = app.win;
  app.seedSample(); W.WTS_nav('prism'); for (let i = 0; i < 4; i++) await app.flushAsync(250);
  app.click('prism_analyse_btn');
  for (let n = 0; n < 200 && !(W.PRiSM_getLastFit && W.PRiSM_getLastFit()); n++) await app.flushAsync(250);
  for (let i = 0; i < 4; i++) await app.flushAsync(250);
}
async function buildupDemo(app) {
  const W = app.win;
  nav(app, 'buildup');
  app.select('bu_src', 'demo'); app.click('bu_demo_load'); app.click('bu_run');
  for (let i = 0; i < 6000; i++) { await app.flushAsync(1); if (!W.WTS_buildup.page.isRunning()) { for (let k = 0; k < 4; k++) await app.flushAsync(1); break; } }
}

module.exports = [
  {
    name: 'EX1 PRiSM demo fit: headline = st.interp.headline, actions / cautions verbatim from the interpretation, X-NUM, button shown after the fit',
    wp: WP, opts: P55,
    async run(app, assert) {
      const E = X(app, assert), W = app.win;
      W.WTS_nav('prism'); for (let i = 0; i < 4; i++) await app.flushAsync(250);
      assert.strictEqual(btnShown(app), false, 'PRiSM with no data: hidden');
      app.seedSample(); W.WTS_nav('home'); app.flush(10); W.WTS_nav('prism'); for (let i = 0; i < 4; i++) await app.flushAsync(250);
      assert.ok(!W.PRiSM_getLastFit() && W.PRiSM_interpretCurrentFit(), 'sample loaded, hand-set parameters interpretable, no fit yet');
      assert.strictEqual(btnShown(app), false, 'no fit → no result → hidden (the hand-set parameters are not explained)');
      assert.strictEqual(E.build('prism').items.filter((i) => i.src === 'PRiSM interpretation').length, 0, 'no interpretation items before a fit');
      await prismFit(app);
      const st = W.PRiSM_state, I = st.interp;
      assert.ok(W.PRiSM_getLastFit() && I && I.headline, 'a fit with an interpretation');
      assert.ok(btnShown(app), 'button shown after the fit');
      const ex = E.build('prism');
      assert.strictEqual(ex.ok, true); assert.strictEqual(ex.route, 'prism');
      assert.strictEqual(ex.headline, I.headline, 'headline verbatim');
      assert.strictEqual(ex.note, 'Built from the app’s own rules and checks — no language model, no network.', 'note');
      const acts = ex.items.filter((i) => i.kind === 'action').map((i) => i.text);
      assert.ok(I.actions.length > 0, 'the interpretation has actions');
      I.actions.forEach((a) => assert.ok(acts.indexOf(norm(a).trim()) !== -1, 'action item: ' + a));
      (I.cautions || []).forEach((c) => assert.ok(ex.items.some((i) => i.kind === 'caution' && i.text === norm(c).trim() && i.src === 'PRiSM interpretation'), 'caution item: ' + c));
      assert.ok(ex.items.some((i) => i.kind === 'finding' && i.text === norm(I.narrative).trim().slice(0, 300) || (i.kind === 'finding' && I.narrative.indexOf(i.text.replace(/…$/, '')) === 0)), 'narrative as a finding');
      assert.ok(ex.items.length <= 40 && ex.items.every((i) => i.text.length <= 300), 'caps');
      assert.ok(ex.sources.indexOf('PRiSM interpretation') !== -1, 'source listed');
      const corpus = [I.headline, I.narrative, (I.actions || []).join(' '), (I.cautions || []).join(' '), app.el('pgBody').textContent, registerCorpus(W)].join(' ');
      xnum(assert, ex, corpus);
      // best of 5 (build reads the page, no state change): noise only adds time, so the minimum is its cost (budget unchanged)
      let ms = Infinity;
      for (let k = 0; k < 5; k++) { const t0 = process.hrtime.bigint(); E.build('prism'); ms = Math.min(ms, Number(process.hrtime.bigint() - t0) / 1e6); }
      assert.ok(ms < 300, 'build on the PRiSM demo ' + ms.toFixed(1) + ' ms (Chromium budget 30 ms; vm harness bound 300 ms)');
    },
  },
  {
    name: 'EX2 Build-up demo: one finding per review finding (rule id in src, the review text); a failed evidence check shows the withheld template, no digits',
    wp: WP, opts: P55,
    async run(app, assert) {
      const E = X(app, assert), W = app.win, RV = W.WTS_buildup.review;
      await buildupDemo(app);
      const st = W.WTS_buildup.page.state();
      assert.ok(st && st.review && st.review.findings.length > 0, 'the demo review has findings');
      assert.ok(btnShown(app), 'button shown after the analysis');
      let ex = E.build('buildup');
      const fi = ex.items.filter((i) => i.src.indexOf('Build-up review ') === 0);
      assert.strictEqual(fi.length, st.review.findings.length, 'one item per review finding');
      st.review.findings.forEach((f, k) => {
        assert.strictEqual(fi[k].src, 'Build-up review ' + f.rule, 'rule id in src');
        assert.strictEqual(fi[k].kind, 'finding');
        assert.strictEqual(fi[k].text, norm(f.id + ' ' + RV.fill(f.template, f.values, W.WTS_buildup.page.fmt)).trim().slice(0, 300), 'the review’s own text');
      });
      xnum(assert, ex, [app.el('pgBody').textContent, st.review.findings.map((f) => RV.fill(f.template, f.values, W.WTS_buildup.page.fmt)).join(' '), registerCorpus(W)].join(' '));
      // a finding whose value has no evidence: the review's own check fails it
      st.review.findings.push({ id: 'F99', rule: 'V9', severity: 'major', template: 'Probe value {x} psi.', values: { x: { v: 1234.5, cat: null, dp: 1, ref: 'ZZ9·nope' } }, ev: ['V9'] });
      try {
        assert.strictEqual(RV.check({ values: st.review.findings[st.review.findings.length - 1].values }, st.analysis).ok, false, 'the review check refuses it');
        ex = E.build('buildup');
        const w = ex.items.find((i) => i.src === 'Build-up review V9');
        assert.ok(w, 'listed');
        assert.strictEqual(w.text, 'F99 ' + F.EXPLAIN_1.buildupWithheldText, 'withheld template verbatim');
        assert.strictEqual(E.WITHHELD, F.EXPLAIN_1.buildupWithheldText, 'the same template');
        assert.ok(!/1234/.test(JSON.stringify(ex)), 'the withheld number is not shown');
      } finally { st.review.findings.pop(); }
      // a unit-bearing finding (pressureA, as in V1 / V2 / V20): filled through the page's own units-aware formatter (converted value + label)
      {
        const idx = RV.evidence(st.analysis), iv = idx.items.D1 && idx.items.D1.values.E1_pwf0;
        assert.ok(iv && iv.cat === 'pressureA', 'the demo has a pressureA evidence value (D1:E1_pwf0)');
        const pv = Math.round(iv.v * 10) / 10;
        st.review.findings.push({ id: 'F98', rule: 'V2', severity: 'major', template: 'The extrapolated reservoir pressure ({p}) is below the bubble point.', values: { p: { v: pv, cat: 'pressureA', dp: 1, ref: 'D1:E1_pwf0' } }, ev: ['D1'] });
        const U = W.WTS_units;
        try {
          assert.strictEqual(RV.check({ values: st.review.findings[st.review.findings.length - 1].values }, st.analysis).ok, true, 'the review check accepts it');
          const f98 = () => E.build('buildup').items.find((i) => i.src === 'Build-up review V2');
          U.setSystem('metric'); app.flush(20);
          let it = f98(), f = st.review.findings[st.review.findings.length - 1];
          assert.ok(it && /kPa\(a\)/.test(it.text), 'Metric: kPa(a) label shown — ' + (it && it.text));
          assert.strictEqual(it.text, norm('F98 ' + RV.fill(f.template, f.values, W.WTS_buildup.page.fmt)).trim(), 'Metric: the page formatter’s text');
          assert.ok(it.text.indexOf(String(pv)) === -1, 'Metric: not the stored psia number');
          U.setSystem('imperial'); app.flush(20);
          it = f98();
          assert.ok(it && /psia/.test(it.text), 'Imperial: psia label shown — ' + (it && it.text));
        } finally { st.review.findings.pop(); U.setSystem('imperial'); app.flush(20); }
      }
      const keep = RV.check;
      RV.check = function () { return { ok: false, nChecked: 1, nFailed: 1, failures: [] }; };
      try {
        ex = E.build('buildup');
        const all = ex.items.filter((i) => i.src.indexOf('Build-up review ') === 0);
        assert.ok(all.length === st.review.findings.length && all.every((i) => i.text === i.text.split(' ')[0] + ' ' + F.EXPLAIN_1.buildupWithheldText), 'check forced to fail → every finding withheld');
        all.forEach((i) => assert.ok(!/\d/.test(i.text.slice(i.text.indexOf(' ') + 1)), 'no digits in a withheld item'));
      } finally { RV.check = keep; }
    },
  },
  {
    name: 'EX3 X-HAS: units false (also with a units Quick Report snapshot), home hidden; AGA-3 numbers alone hidden; Flare hidden until Calculate, then shown via wts:autosaved; wellkill shown at the sync point',
    wp: WP, opts: P55,
    run(app, assert) {
      const E = X(app, assert), W = app.win;
      nav(app, 'units');
      assert.strictEqual(E.has('units'), F.EXPLAIN_1.unitsHas, 'has(units) false');
      assert.strictEqual(btnShown(app), false, 'button hidden on units');
      assert.ok(app.el('pgExplainBtn'), 'the button exists (patch E1)');
      const snaps = JSON.parse(app.storage.getItem('wts_report_snapshots') || '{}');
      snaps.units = { title: 'Unit Conversions', at: Date.now(), html: '<div class="rp-sec">✓ snapshot only</div>' };
      app.storage.setItem('wts_report_snapshots', JSON.stringify(snaps));
      nav(app, 'home'); nav(app, 'units');
      assert.strictEqual(E.has('units'), F.EXPLAIN_1.unitsHasWithSnapshot, 'a Quick Report snapshot does not count');
      assert.strictEqual(btnShown(app), false, 'still hidden');
      nav(app, 'home'); assert.strictEqual(btnShown(app), false, 'home hidden');
      nav(app, 'wellkill');
      assert.ok(btnShown(app), 'wellkill: results on render → shown at the H3 sync point');
      assert.ok(E.build('wellkill').items.some((i) => i.kind === 'verdict'), 'wellkill verdicts listed');
      nav(app, 'aga3');
      app.click(app.findAll('#pgBody button').find((b) => /Calculate/i.test(b.textContent))); app.flush(1000);
      assert.ok(app.el('a_res').querySelector('.rrow'), 'AGA-3 numbers after Calculate');
      assert.strictEqual(E.has('aga3'), false, 'numbers without a verdict, notes or warnings: nothing to explain (method badges do not count)');
      assert.strictEqual(btnShown(app), false, 'AGA-3 stays hidden');
      nav(app, 'flare');
      assert.strictEqual(btnShown(app), false, 'Flare before Calculate: hidden');
      app.click(app.findAll('#pgBody button').find((b) => /Calculate/i.test(b.textContent)));
      assert.strictEqual(btnShown(app), false, 'right after the click: still hidden (the result comes before the autosave)');
      app.flush(1000);
      assert.ok(E.has('flare') && btnShown(app), 'Flare after Calculate: shown by the document wts:autosaved listener');
      // best of 5 (syncHeader is idempotent on an unchanged page): noise only adds time, so the minimum is its cost (budget unchanged)
      let ms = Infinity;
      for (let k = 0; k < 5; k++) { const t0 = process.hrtime.bigint(); E.syncHeader('flare'); ms = Math.min(ms, Number(process.hrtime.bigint() - t0) / 1e6); }
      assert.ok(ms < 50, 'syncHeader ' + ms.toFixed(2) + ' ms (Chromium budget 5 ms; vm bound 50 ms)');
      ['help', 'account', 'admin'].forEach((r) => assert.strictEqual(E.has(r), false, r + ' never shows the button'));
    },
  },
  {
    name: 'EX4 fixed order, duplicates collapsed, ≤ 40 items, ≤ 300 chars, queued providers used, stale and state warnings listed, methods alone do not show the button',
    wp: WP, opts: P55,
    run(app, assert) {
      const E = X(app, assert), W = app.win;
      W.WTS_explain.queue.push(['units', () => ({ items: [
        { kind: 'method', sev: 'warn', text: 'M1', src: 'probe' }, { kind: 'warning', sev: 'warn', text: 'W1', src: 'probe' }, { kind: 'action', sev: 'info', text: 'A1', src: 'probe' },
        { kind: 'verdict', sev: 'ok', text: '✓ V1', src: 'probe' }, { kind: 'input', sev: 'info', text: 'I1', src: 'probe' }, { kind: 'stale', sev: 'warn', text: 'S1', src: 'probe' },
        { kind: 'caution', sev: 'warn', text: 'C1', src: 'probe' }, { kind: 'finding', sev: 'info', text: 'F1', src: 'probe' }, { kind: 'finding', sev: 'info', text: 'F1', src: 'probe 2' },
        { kind: 'finding', sev: 'info', text: 'x'.repeat(400), src: 'probe' }], sources: ['probe'] })]);
      nav(app, 'units');
      assert.ok(btnShown(app), 'a provider item shows the button');
      const ex = E.build('units');
      assert.deepStrictEqual(J(ex.items.filter((i) => /^probe/.test(i.src)).map((i) => i.kind)),
        ['verdict', 'finding', 'finding', 'action', 'caution', 'warning', 'stale', 'input', 'method'], 'fixed order');
      assert.strictEqual(ex.items.filter((i) => i.text === 'F1').length, 1, 'duplicate collapsed');
      assert.ok(ex.items.every((i) => i.text.length <= 300), 'text ≤ 300'); assert.ok(ex.items.some((i) => /…$/.test(i.text)), 'long text clipped with an ellipsis');
      const many = []; for (let i = 0; i < 60; i++) many.push({ kind: 'finding', sev: 'info', text: 'N' + i, src: 'p' });
      E.register('units', () => ({ items: many }));
      const ex2 = E.build('units');
      assert.strictEqual(ex2.items.length, 40, 'at most 40 items'); assert.ok(ex2.truncated > 0, 'truncated count');
      const kinds = ex2.items.map((i) => E.ORDER.indexOf(i.kind));
      assert.ok(kinds.every((k, i) => i === 0 || kinds[i - 1] <= k), 'order kept after the cap');
      // a stale status and WTS_state warnings on a page with nothing else (gascalc before any calc)
      nav(app, 'chokecnv');
      const r = 'chokecnv';
      const base = E.has(r);
      W.WTS_state[r] = { warnings: [{ code: 'PROBE', msg: 'Probe warning from the page state.' }] };
      assert.ok(E.has(r), 'state warnings count for X-HAS');
      assert.ok(E.build(r).items.some((i) => i.kind === 'warning' && i.text === 'Probe warning from the page state.'), 'state warning listed');
      delete W.WTS_state[r];
      if (W.WTS_shell && typeof W.WTS_shell.markStale === 'function') {
        const keep = W.WTS_shell.status;
        W.WTS_shell.status = (route) => (route === r ? { state: 'stale', text: 'Inputs changed: probe' } : keep(route));
        try { assert.ok(E.has(r), 'a stale status counts'); assert.ok(E.build(r).items.some((i) => i.kind === 'stale' && i.text === 'Inputs changed: probe'), 'stale item'); }
        finally { W.WTS_shell.status = keep; }
      }
      // methods alone: a route whose only items are register rows
      W.WTS_methods.register({ key: 'zz55.probe', module: 'zz55', title: 'Probe method', status: 'provisional', kind: 'method', source: 'test', test: null, usedBy: ['zz55page'], isDefault: false });
      assert.strictEqual(E.has('zz55page'), false, 'method badges alone do not show the button');
      assert.ok(E.build('zz55page').items.some((i) => i.kind === 'method' && /Probe method/.test(i.text)), 'but they are listed in the panel');
      assert.strictEqual(base, false, 'chokecnv starts with nothing to explain');
    },
  },
  {
    name: 'EX5 provisional badges: the wellkill rheology method is labelled provisional; a DFIT label note is a caution',
    wp: WP, opts: P55,
    run(app, assert) {
      const E = X(app, assert), W = app.win;
      nav(app, 'wellkill');
      const ex = E.build('wellkill');
      const m = ex.items.find((i) => i.kind === 'method' && i.ref === 'wk.bullhead.rheology');
      assert.ok(m, 'wellkill rheology method listed: ' + JSON.stringify(ex.items.filter((i) => i.kind === 'method').map((i) => i.ref)));
      assert.ok(/provisional — not verified against a published example$/.test(m.text) && m.sev === 'warn' && m.src === 'Methods register', 'provisional badge text');
      xnum(assert, ex, [app.el('pgBody').textContent, registerCorpus(W)].join(' '));
      nav(app, 'prism');
      W.WTS_state.dfit = { labelsCalibrated: false, labelNote: 'Closure labels are provisional — not yet calibrated.' };
      const ex2 = E.build('prism');
      assert.ok(ex2.items.some((i) => i.kind === 'caution' && i.src === 'DFIT labels' && i.sev === 'warn' && i.text === 'Closure labels are provisional — not yet calibrated.'), 'DFIT label note');
      assert.ok(E.has('prism'), 'the note shows the button');
    },
  },
  {
    name: 'EX6 the dialog: rp-skip modal outside #pgBody, focus trap, Esc returns focus to the button, Copy as text; report model and autosave unchanged; navigation closes it',
    wp: WP, opts: P55,
    run(app, assert) {
      const E = X(app, assert), W = app.win, D = app.document;
      nav(app, 'wellkill');
      app.flush(1500);
      const m0 = model(app), rec0 = app.storage.getItem('wts_page_wellkill'), snap0 = app.storage.getItem('wts_report_snapshots');
      const b = app.el('pgExplainBtn');
      assert.ok(!b.hidden && b.textContent === 'Why?' && b.getAttribute('aria-label') === 'Explain this result', 'button "Why?" with its aria-label');
      app.click(b); app.flush(10);
      const dlg = app.el('wts_explain_dlg');
      assert.ok(dlg && E.isOpen(), 'dialog open');
      assert.strictEqual(dlg.tagName.toLowerCase(), 'dialog');
      assert.ok(dlg.classList.contains('rp-skip') && dlg.hasAttribute('data-rp-nosnap'), 'rp-skip, data-rp-nosnap');
      assert.ok(!app.el('pgBody').contains(dlg), 'outside #pgBody');
      assert.strictEqual(dlg.getAttribute('aria-modal'), 'true'); assert.strictEqual(dlg.getAttribute('aria-labelledby'), 'wts_explain_title');
      assert.ok(/Explain this result/.test(dlg.textContent) && /no language model, no network/.test(dlg.textContent), 'title and note');
      assert.ok(dlg.querySelectorAll('li').length === E.build('wellkill').items.length, 'one line per item');
      assert.ok(dlg.contains(D.activeElement), 'focus inside the dialog');
      const f = Array.from(dlg.querySelectorAll('button, [href], [tabindex]')).filter((e) => e.getAttribute('tabindex') !== '-1');
      f[f.length - 1].focus(); app.key(dlg, 'Tab');
      assert.strictEqual(D.activeElement, f[0], 'Tab on the last control wraps to the first');
      const fe = { key: 'Tab', shiftKey: true };
      f[0].focus(); dlg.dispatchEvent(Object.assign(new W.Event('keydown', { bubbles: true, cancelable: true }), fe));
      assert.strictEqual(D.activeElement, f[f.length - 1], 'Shift+Tab on the first wraps to the last');
      app.click(dlg.querySelector('[data-wx-copy]'));
      app.flush(10);
      const clip = app.clipboard == null ? null : String(app.clipboard && app.clipboard.text != null ? app.clipboard.text : app.clipboard);
      assert.ok(clip && clip.indexOf('Explain this result — ') === 0 && clip.indexOf('Built from the app') !== -1, 'copied text: ' + String(clip).slice(0, 80));
      assert.strictEqual(dlg.querySelector('[data-wx-copy]').textContent, 'Copied', 'button says Copied');
      assert.strictEqual(E.text().split('\n')[0], 'Explain this result — ' + app.el('pgTitle').textContent.trim(), 'text() first line');
      assert.strictEqual(model(app), m0, 'report model unchanged with the dialog open');
      app.key(dlg, 'Escape');
      assert.ok(!app.el('wts_explain_dlg') && !E.isOpen(), 'Esc closes');
      assert.strictEqual(D.activeElement, b, 'focus back on #pgExplainBtn');
      app.flush(1500);
      assert.strictEqual(app.storage.getItem('wts_page_wellkill'), rec0, 'autosaved page record unchanged');
      assert.strictEqual(app.storage.getItem('wts_report_snapshots'), snap0, 'report snapshots unchanged');
      E.open('wellkill'); assert.ok(E.isOpen(), 'open() again');
      nav(app, 'units');
      assert.ok(!app.el('wts_explain_dlg'), 'navigation closes the dialog');
      E.open('units'); assert.ok(/Nothing to explain on this page yet/.test(app.el('wts_explain_dlg').textContent), 'empty state'); E.close();
    },
  },
  {
    name: 'EX7 exactly the four frozen listeners and no timer; patch idempotent, F1 stays Help; iOS safe-area rule present',
    wp: WP, opts: P55,
    run(app, assert, ctx) {
      X(app, assert);
      const src = fs.readFileSync(path.join(DIR, '49-calc-explain.js'), 'utf8').split('// === SELF-TEST ===')[0];
      const L = []; const re = /\b(d0|window)\.addEventListener\('([^']+)'/g; let m;
      while ((m = re.exec(src))) L.push([m[1] === 'd0' ? 'document' : 'window', m[2]]);
      assert.deepStrictEqual(L.map((x) => x.join(':')).sort(), F.EXPLAIN_1.listeners.map((x) => x.join(':')).sort(), 'the four frozen listeners (W0-C4)');
      assert.ok(!/document\.addEventListener|G\.addEventListener|setTimeout|setInterval|requestAnimationFrame/.test(src), 'no other document / window listener, no timer');
      const other = (src.match(/\.addEventListener\('([^']+)'/g) || []).map((s) => s.replace(/^\.addEventListener\('|'$/g, '')).filter((s) => ['wts:autosaved', 'wts:job-done', 'prism:fit-updated', 'prism:dfit-updated'].indexOf(s) === -1);
      assert.deepStrictEqual(other.sort(), ['cancel', 'click', 'click', 'keydown'], 'element listeners only: dialog keydown / click / cancel, button click');
      nav(app, 'wellkill'); app.flush(2000);
      assert.strictEqual(app.pendingTimers(), 0, 'no pending timer');
      const H = ctx.harness, M = require(path.join(DIR, 'v55-host-patch.js'));
      assert.ok(M.EDITS.length === 2 && M.EDITS === M.PLANNED, 'EDITS = PLANNED');
      const plain = H.unpatchedHtml(['v55']), once = M.patch(plain), twice = M.patch(once);
      assert.ok(once !== plain && twice === once, 'idempotent');
      assert.strictEqual(once.split('id="pgExplainBtn"').length, 2, 'one button');
      assert.ok(once.indexOf('id="pgExplainBtn" class="pg-help pg-explain" aria-label="Explain this result" title="Explain this result" hidden>Why?</button>') !== -1, 'hidden by default, label Why?');
      assert.ok(/WTS_help\.syncHeader\(page\);[^\n]*\n[^\n]*WTS_explain\.syncHeader\(page\)/.test(once), 'E2 right after the H3 help sync line');
      assert.ok(!/F1/.test(once.slice(once.indexOf('<!--v55-host-patch:E1-->'), once.indexOf('Why?</button>') + 13)), 'the Explain button claims no F1');
      nav(app, 'wellkill');
      app.key(app.document.body, 'F1');
      app.flush(50);
      assert.strictEqual(app.win.WTS_help.current ? app.win.WTS_help.current() : 'help', 'help', 'F1 opens Help (help page)');
      assert.ok(!app.win.WTS_explain.isOpen(), 'F1 does not open Explain');
      const ios = fs.readFileSync(path.join(DIR, '..', 'ios-app', 'ios-additions', 'ios-styles.css'), 'utf8');
      assert.ok(/html\.ios-app #wts_explain_dlg[^{]*\{[^}]*env\(safe-area-inset-top\)[^}]*env\(safe-area-inset-bottom\)/.test(ios), 'html.ios-app #wts_explain_dlg safe-area rule');
    },
  },
  {
    name: 'EX8 providers: Well Performance = the page\u2019s own WTS_wp_check items; Test Data Sheet findings and Programme & cost; Well Dynamics well state',
    wp: WP, opts: P55,
    run(app, assert) {
      const E = X(app, assert), W = app.win;
      nav(app, 'wellperf'); app.flush(500);
      const chk = W.WTS_wellperf_page.state().chk;
      assert.ok(chk && Array.isArray(chk.items) && chk.items.length > 0, 'the page check has items on the default well');
      assert.ok(btnShown(app), 'button shown on wellperf');
      const ex = E.build('wellperf'), wp = ex.items.filter((i) => i.src === 'Well Performance checks');
      chk.items.forEach((c) => assert.ok(wp.some((i) => i.text === norm(c.msg).trim().slice(0, 300) || i.text.replace(/\u2026$/, '') === norm(c.msg).trim().slice(0, i.text.length - 1)), 'check item listed: ' + c.code));
      wp.forEach((i) => assert.ok(i.kind === 'warning' && ['ok', 'info', 'warn', 'bad'].indexOf(i.sev) !== -1, 'warning item'));
      assert.strictEqual(wp.filter((i) => i.ref === chk.items[0].code).length, 1, 'code kept as ref');
      xnum(assert, ex, [app.el('pgBody').textContent, chk.items.map((c) => c.msg).join(' '), registerCorpus(W)].join(' '));
      nav(app, 'testlog');
      W.WTS_state.testlog = { ok: true, periods: [], findings: [{ code: 'TIME_GAP', severity: 'warn', text: 'Reading interval jumps from 1 h to 3 h at row 12.', rows: [11] }], ts: 1 };
      W.WTS_state.testcost = { ok: true, P50: 1, warnings: [{ code: 'N_SMALL', msg: 'n raised to 100.' }], label: 'estimate from your rates and durations \u2014 not a quotation' };
      const t = E.build('testlog');
      assert.ok(t.items.some((i) => i.kind === 'warning' && i.sev === 'warn' && i.src === 'Test Data Sheet checks' && i.text === 'TIME_GAP: Reading interval jumps from 1 h to 3 h at row 12.'), 'testlog finding');
      assert.ok(t.items.some((i) => i.kind === 'warning' && i.src === 'Programme & cost' && i.text === 'n raised to 100.'), 'cost warning');
      assert.ok(t.items.some((i) => i.kind === 'caution' && i.src === 'Programme & cost' && i.text === 'estimate from your rates and durations \u2014 not a quotation'), 'cost label');
      delete W.WTS_state.testcost;
      nav(app, 'welldyn'); app.flush(200);
      W.WTS_state.welldyn = { v: 1, ok: true, state: 'loading' };
      assert.ok(E.build('welldyn').items.some((i) => i.src === 'Well Dynamics' && i.kind === 'finding' && i.sev === 'warn' && i.text === 'Well state at the shown time: loading.'), 'welldyn state');
    },
  },
];
