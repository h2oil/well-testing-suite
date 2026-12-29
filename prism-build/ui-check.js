#!/usr/bin/env node
// prism-build/ui-check.js — gates of the page layout (release 6.3, docs/UI-PLAN.md section 8). Every part ends with 0 or 1.
//
//   node prism-build/ui-check.js --compare --old <old html> [--new <html>] [--route a,b] [--size 1440x900] [--sys imperial,metric]
//                                [--no-project] [--out <json>] [--verbose]
//     Opens every page of the old and of the new build side by side, does the same on both (tests/_ui63-cases.js) and compares: report model
//     (headings, rows, order, label, value, unit, texts, number of charts), fingerprint and run hashes, page state, CSV, JSON, project file; then
//     with every tab opened (those of the kit and those a page draws itself, with Calculate pressed in each) and once with all folds open; the menu
//     hidden and the help open (when the new page has them); then the new project file in both. What stands on the page beside each field and in the
//     results is compared too (`page`), as the report of some pages does not read all of it.
//     A page with exports of its own (exports: ['pdf', …] in its case) gets the files compared too, line by line (ui-check-exports.js).
//     Wanted differences stand in tests/_ui63-allowed.js with their reason. The old build of 6.5 is the page of release 6.4 (807ed40).
//   node prism-build/ui-check.js --write-order <route> --old <old html>
//     Prints the table for moved fields, WTS_rpOrder[route], from the old page (3.15).
//   node prism-build/ui-check.js --list            the pages
//
//   node prism-build/ui-check.js --layout | --keys | --tasks | --access | --app   [--route a,b] [--size 1440x900,…] [--sys imperial] [--shots <dir>] [--out <json>] [--verbose]
//     The new page alone (ui-check-forms.js; limits in tests/_ui63-limits.js). --layout: every page and tab in 13 sizes, menu shown and hidden, help open, both unit
//     systems. --keys: Tab through every page, menus, left menu, help; a value typed and the page left at once. --tasks: clicks on the way to a thing.
//     --access: names, contrast, nothing spoken while a test runs, paper. --app: the page of the iPhone app with its insets as numbers.
//     --layout --screens <json> writes the length of every page, the source of the limits.
// Playwright and Chromium must be installed; nothing is ever installed. The page clock is paused, so both sides see the same timers and dates.
'use strict';
const fs = require('fs');
const path = require('path');
const P = require('./pw-session');
const EXPORTS = require('./ui-check-exports.js');
const TABS = require('./ui-check-tabs.js');

const argv = process.argv.slice(2);
const flag = (n) => argv.includes(n);
const arg = (n, d) => { const i = argv.indexOf(n); return i >= 0 && argv[i + 1] !== undefined ? argv[i + 1] : d; };
const CLOCK = { mode: 'install', time: '2026-12-25T08:00:00Z' };
const SEED = { h2viz3d_prefs: { mode: '2d', speed: 1, labels: 'equip' }, wts_ui_nav_hidden: '0', wtspref_ui63_hint: '1' };
const STEPS = ['open', 'calc', 'example', 'own', 'second', 'edge'];

// ── in the page ───────────────────────────────────────────────────────────
// Everything that leaves the page, without times. Runs unchanged in the old and in the new build.
function readPage(route) {
  const out = { errors: [] }, t = (n, f) => { try { out[n] = f(); } catch (e) { out.errors.push(n + ': ' + e.message); } };
  const lean = (m) => { if (!m) return m; const o = Object.assign({}, m); ['ctx', 'date', 'at', 'data', 'generated'].forEach((k) => delete o[k]); return o; };      // PRiSM and jobs have a model of their own form
  const pic = (k, v) => (v && typeof v === 'object' && v.type === 'chart' ? { type: 'chart', svg: !!v.svg, w: Math.round(v.w), h: Math.round(v.h), series: v.series ? v.series.length || Object.keys(v.series).length : 0, drawn: String(v.src || v.png || '').length > 400 } : k === 'ctx' ? undefined : v);
  t('model', () => { const m = window.WTS_reportModel && window.WTS_reportModel.page({}); return JSON.parse(JSON.stringify(lean(m) || null, pic)); });
  t('fingerprint', () => { const R = window.WTS_report; return R && R.canonicalModel(route) ? R.fingerprintSync().hex16 : null; });
  t('run', () => { const m = window.WTS_reportModel && window.WTS_reportModel.page({}), s = m && window.WTS_runSnap && window.WTS_runSnap.build(m, { route }); return s && s.hashes ? s.hashes : null; });
  t('csv', () => window.WTS_resultsToCSV(window.WTS_pageResults()));
  t('json', () => { const d = window.WTS_pageResults(); return { inputs: d.inputs, results: d.results, unitSystem: d.unitSystem }; });
  // the page as it is read: label, value and state of every field that can be seen, the lines of the results, the headings of cards and tables
  t('page', () => { const g = document.getElementById('pgBody'), vis = (e) => e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden' && !e.closest('.wts-pane-off,[data-pane-off]'), txt = (e) => { const c = e.cloneNode(true); c.querySelectorAll('.wts-u,.wts-u0,.wts-tabs-n,script,style').forEach((n) => n.remove()); return c.textContent.replace(/\b\d{1,2}:\d\d(:\d\d)?\b/g, '').replace(/\s+/g, ' ').trim(); }; return { fields: [...g.querySelectorAll('input:not([type=hidden]):not([type=file]),select,textarea')].filter(vis).map((e) => { const l = e.closest('.fg-item') && e.closest('.fg-item').querySelector('label') || e.closest('label'); return [e.id || '', l ? txt(l).slice(0, 90) : '', /checkbox|radio/.test(e.type) ? e.checked : e.type === 'number' && window.WTS_units.displayValue ? window.WTS_units.displayValue(e) : e.value, e.disabled || !!e.readOnly].join(' | '); }), lines: [...g.querySelectorAll('.card-title,.rbox-title,.rrow,.dtable tr,.kpi')].filter(vis).map(txt) }; });
  t('state', () => { if (window.WTS_pageAutosave) window.WTS_pageAutosave.flush(); const s = JSON.parse(localStorage.getItem('wts_page_' + route) || 'null'); if (s) { delete s.t; delete s.ts; delete s.at; } return s; });
  return out;
}
function doStep(o) {
  const g = document.getElementById('pgBody'), vis = (e) => e.getClientRects().length > 0;
  const calc = () => { [...g.querySelectorAll('button[onclick]')].filter((b) => /^\s*(window\.)?calc[A-Z]/.test(b.getAttribute('onclick')) && vis(b)).slice(0, 8).forEach((b) => b.click()); };
  const put = (e, v) => { e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); };
  const free = o.free || [], nums = () => [...g.querySelectorAll('input[type=number]')].filter((e) => e.id && free.indexOf(e.id) < 0 && vis(e) && !e.disabled && !e.readOnly && !e.closest('[data-no-persist]')).map((e) => e.id);
  if (o.step === 'calc') { if (!g.querySelector('button[onclick*=calc]')) return false; calc(); return true; }
  if (o.step === 'example') { const b = o.demo ? g.querySelector(o.demo) : [...g.querySelectorAll('button')].filter((x) => vis(x) && /^(load\s+(an?\s+|the\s+)?)?(example|demo|sample)\b/i.test(x.textContent.trim()))[0]; if (!b) return false; b.click(); return true; }
  if (o.step === 'second') { const ids = nums(); if (!ids.length) return false; ids.forEach((id) => { const e = document.getElementById(id), x = e ? parseFloat(e.value) : NaN; if (e && isFinite(x) && x) put(e, String(+(x * 1.1).toPrecision(5))); }); calc(); return true; }
  if (o.step === 'edge') { const ids = nums(), s = [...g.querySelectorAll('select')].filter((e) => e.id && free.indexOf(e.id) < 0 && vis(e) && !e.disabled && !e.multiple && e.options.length > 1 && !e.closest('[data-no-persist]'))[0]; if (!ids.length && !s) return false; if (s) { s.selectedIndex = s.options.length - 1; s.dispatchEvent(new Event('change', { bubbles: true })); } const e = ids.length && document.getElementById(ids[0]); if (e) put(e, ''); calc(); return true; }
  if (o.js) { (0, eval)('(function(){' + o.js + '\n})()'); return true; }
  return false;
}
// what leaves the page on both sides; the files a page makes itself in place of the readers above, when its case names them
async function readBoth(S, route, advance) {
  // 6.6: a page that calculates by itself (WTS_pageKit, live) is compared after a press of its Calculate buttons on both sides: the old page has no result before
  const press = (require('./tests/_ui63-cases.js')[route] || {}).press || '', own = press[0] === '#' ? press : '', also = own ? '' : press;      // `press`: '#id' = a button the old page needs; else a button of the page whose name does not begin with calc (kwToHP), pressed on both sides as well
  if (await S[1].page.evaluate((r) => !!(window.WTS_pageKit && window.WTS_pageKit.isLive(r)), route)) { LIVE[route] = 1; await Promise.all(S.map((s) => s.page.evaluate(([own, also]) => { if (own) document.querySelector(own).click(); [...document.querySelectorAll('#pgBody button[onclick]')].filter((b) => (/^\s*(window\.)?calc[A-Z]/.test(b.getAttribute('onclick')) || (also && b.getAttribute('onclick').indexOf(also + '(') === 0)) && !/UseZ/.test(b.getAttribute('onclick')) && !b.closest('[data-pane-off]')).forEach((b) => b.click()); }, [own, also]))); await Promise.all(S.map((s) => advance(s, 250))); }
  const R = await Promise.all(S.map((s) => s.page.evaluate(readPage, route))), C = require('./tests/_ui63-cases.js')[route] || {};
  return C.exports ? EXPORTS.add(S, R, route, C.exports, (ms) => Promise.all(S.map((s) => advance(s, ms)))) : R;
}
const LIVE = {};
const routesOf = (p) => p.evaluate(() => [...new Set([...document.querySelectorAll('#sidebar .nav-btn[data-p]')].map((b) => b.dataset.p))].filter((r) => !/^(account|admin)$/.test(r)));

// ── comparing ─────────────────────────────────────────────────────────────
function diff(a, b, at, out) {
  if (out.length > 60 || a === b) return out;
  if (a && b && typeof a === 'object' && typeof b === 'object' && Array.isArray(a) === Array.isArray(b)) {
    if (Array.isArray(a) && a.length !== b.length) out.push({ at: at + '.length', old: a.length, new: b.length });
    [...new Set(Object.keys(a).concat(Object.keys(b)))].forEach((k) => { if (k !== 'appVersion') diff(a[k], b[k], at + '.' + k, out); });      // two releases have two numbers
    return out;
  }
  if (typeof a === 'string' && typeof b === 'string' && a.length + b.length > 400) { let i = 0; while (a[i] === b[i]) i++; out.push({ at: at + '@' + i, old: a.slice(Math.max(0, i - 60), i + 90), new: b.slice(Math.max(0, i - 60), i + 90) }); return out; }
  out.push({ at, old: a, new: b }); return out;
}
// Charts follow the width of their box (R2): a size may differ by at most 12 %, both sides must be drawn. Everything else must be equal.
function sizes(list, anySize) { return list.filter((d) => !(/^model\..*\.(w|h)$/.test(d.at) && d.old > 0 && d.new > 0 && (anySize || Math.abs(d.new / d.old - 1) <= 0.12))); }
function allowedList() {
  const L = require('./tests/_ui63-allowed.js');
  L.forEach((x, i) => { if (!x.reason || !x.section || !x.route || !((x.at || x.added) instanceof RegExp)) throw new Error('tests/_ui63-allowed.js entry ' + (i + 1) + ' needs route, at, reason and section'); });
  return L;
}

async function compare() {
  const oldFile = arg('--old'), newFile = arg('--new', path.join(P.ROOT, P.PAGE)); if (!oldFile) throw new Error('--old <old html> is missing');
  const size = arg('--size', '1440x900').split('x').map(Number), systems = arg('--sys', 'imperial,metric').split(','), only = arg('--route') ? arg('--route').split(',') : null;
  const ALLOWED = allowedList(), used = new Set();
  const pw = P.loadPlaywright(); if (!pw) throw new Error('Playwright is not installed');
  const srv = [await P.startServer({ pageHtml: fs.readFileSync(oldFile, 'utf8') }), await P.startServer({ pageHtml: fs.readFileSync(newFile, 'utf8') })];
  const browser = await P.launch(pw), t0 = Date.now(), bad = [], sizeOnly = {}, empty = {}; let states = 0, pages = 0, rows = 0;
  const count = (m) => { let n = 0; (function walk(x) { if (Array.isArray(x)) x.forEach(walk); else if (x && typeof x === 'object') { if (x.label !== undefined || x.text !== undefined || x.type === 'chart') n++; if (Array.isArray(x.rows)) n += x.rows.length; Object.keys(x).forEach((k) => { if (k !== 'rows') walk(x[k]); }); } })(m); return n; };
  const both = (S, f) => Promise.all(S.map(f));
  const advance = async (s, ms) => { for (let t = 0; t < ms; t += 250) { await s.advance(250); await P.sleep(4); } if (s.render) await s.render(); };
  // a part that a file of the new page has and the old one has not (`added`: its first line, `until`: the first line after it) is taken out before the comparison
  const without = (route, A, B) => ALLOWED.forEach((x, i) => { if (!x.added || (x.route !== '*' && x.route !== route) || !A.exports || !B.exports) return;
    Object.keys(B.exports).forEach((k) => { const o = A.exports[k], n = B.exports[k], has = (q) => x.added.test(String(q.title));
      if (o && n && Array.isArray(o.sections) && Array.isArray(n.sections)) { const a = n.sections.findIndex(has); if (a >= 0 && !o.sections.some(has)) { n.sections.splice(a, 1); used.add(i); } return; }      // the report as an object
      if (!o || !n || !Array.isArray(o.text) || !Array.isArray(n.text) || o.text.some((t) => x.added.test(t))) return;
      const a = n.text.findIndex((t) => x.added.test(t)); if (a < 0) return; let z = a + 1; while (z < n.text.length && !x.until.test(n.text[z])) z++; n.text.splice(a, z - a); n.lines = n.text.length; used.add(i); }); });
  const check = (route, sys, step, A, B, anySize) => {
    states++; without(route, A, B);
    if (A.model && B.model) { rows += count(A.model); if (!count(A.model)) empty[route] = 1; else delete empty[route]; }
    const all = []; Object.keys(A).concat(Object.keys(B)).filter((k, i, a) => a.indexOf(k) === i).forEach((k) => diff(A[k], B[k], k, all));
    let left = sizes(all, anySize); if (left.length < all.length) { sizeOnly[route] = 1; left = left.filter((d) => d.at !== 'run.shown'); }      // `shown` is the hash of the embedded text with the size of the charts in it

    left.forEach((d) => { const k = ALLOWED.findIndex((x) => x.at && (x.route === '*' || x.route === route) && x.at.test(d.at) && (!x.step || x.step.test(step)) && (!x.text || (x.text.test(String(d.old)) && x.text.test(String(d.new))))); if (k >= 0) { used.add(k); return; } bad.push(Object.assign({ route, sys, step }, d)); });
    if (flag('--verbose')) console.log('   ' + route + ' ' + sys + ' ' + step + (left.length ? '  ' + left.length + ' differences' : ''));
  };
  try {
    for (const sys of systems) {
      const S = await both(srv, (x) => P.freshSession(browser, { base: x.base, viewport: { width: size[0], height: size[1] }, clock: CLOCK, seed: Object.assign({}, SEED, { wts_unit_system: sys }, sys === 'metric' ? { wtspref_decimal_comma: '1' } : {}) }));
      await both(S, (s) => s.page.evaluate((y) => { if (window.WTS_units.getSystem() !== y) window.WTS_units.setSystem(y); }, sys));
      const R = await both(S, (s) => routesOf(s.page)); if (JSON.stringify(R[0]) !== JSON.stringify(R[1])) bad.push({ route: '*', sys, step: 'pages', at: 'routes', old: R[0].join(' '), new: R[1].join(' ') });
      const routes = R[0].filter((r) => !only || only.includes(r)); pages = Math.max(pages, routes.length);
      for (const r of routes) {
        const C = CASES[r] || {}, wait = C.wait || 600, e0 = S.map((s) => s.errors.length);
        await both(S, async (s) => { await P.navTo(s, r); await advance(s, 250); });
        for (const st of STEPS) {
          const jobs = st === 'open' ? [['open']] : st === 'own' ? (C.own || []) : (C.skip || []).includes(st) ? [] : [[st]];
          for (const [name, js] of jobs) {
            if (st !== 'open') { const did = await both(S, (s) => s.page.evaluate(doStep, { step: js ? null : st, js, free: C.free, demo: C.demo })); if (!did[0] && !did[1]) continue; if (did[0] !== did[1]) bad.push({ route: r, sys, step: name, at: 'step', old: did[0], new: did[1] }); await both(S, (s) => advance(s, wait)); }
            const [A, B] = await readBoth(S, r, advance); check(r, sys, name, A, B);
          }
        }
        await variants(S, r, sys, check, advance, (d) => bad.push(d));      // in its last state
        S.forEach((s, i) => { if (s.errors.length > e0[i] && i) bad.push({ route: r, sys, step: 'errors', at: 'pageerror', old: null, new: s.errors.slice(e0[i]).map((x) => x.message).join(' | ').slice(0, 300) }); });
      }
      if (!flag('--no-project')) {
        // the project file: same content; then the file of the new page opened in both
        const file = await both(S, (s) => s.page.evaluate(() => { window.WTS_nav('home'); const p = JSON.parse(JSON.stringify(window.WTS_project.payload())); return p; }));
        const strip = (p) => JSON.parse(JSON.stringify(p, (k, v) => (/^(savedAt|at|t|ts|updated|savedMs|modified)$/.test(k) || k === 'meta' ? undefined : typeof v === 'string' && v[0] === '{' ? (() => { try { return JSON.parse(v); } catch (e) { return v; } })() : v)));
        const a = strip(file[0]).modules, b = strip(file[1]).modules; delete a.runs; delete b.runs;
        check('project', sys, 'file', { project: a }, { project: b });
        await both(S, async (s) => { await s.page.evaluate((f) => { window.WTS_project.loadFromObject(f); }, file[1]); await advance(s, 1500); });
        for (const r of routes) {
          await both(S, async (s) => { await P.navTo(s, r); await advance(s, CASES[r] && CASES[r].wait || 250); });
          const O = (CASES[r] || {}).oldTabs; if (O) { const id = await S[1].page.evaluate((k) => { const l = window.WTS_panes.list().find((x) => x.key === k); return l ? l.id : ''; }, r); await S[0].page.evaluate((i) => { const b = document.getElementById(i); if (b) b.click(); }, typeof O === 'string' ? O + id : O[id] || '-'); await both(S, (s) => advance(s, 250)); }
          const [A, B] = await readBoth(S, r, advance); check(r, sys, 'file opened', A, B);
        }
      }
      await both(S, (s) => s.close());
      console.log('[ui-check] ' + sys + ': ' + routes.length + ' pages, ' + states + ' states compared so far, ' + bad.length + ' differences, ' + Math.round((Date.now() - t0) / 1000) + ' s');
    }
  } finally { await browser.close(); await Promise.all(srv.map((x) => x.close())); }
  if (arg('--out')) fs.writeFileSync(arg('--out'), JSON.stringify({ bad, sizeOnly: Object.keys(sizeOnly) }, null, 1));
  const by = {}; bad.forEach((d) => { (by[d.route] = by[d.route] || []).push(d); });
  Object.keys(by).forEach((r) => { console.log('FAIL ' + r + ' (' + by[r].length + ')'); by[r].slice(0, flag('--verbose') ? 40 : 4).forEach((d) => console.log('     ' + d.sys + ', ' + d.step + ', ' + d.at + '\n       old ' + JSON.stringify(d.old) + '\n       new ' + JSON.stringify(d.new))); });
  ALLOWED.forEach((x, i) => { if (!used.has(i) && !only) console.log('[note] allowed difference not met: ' + x.route + ' ' + (x.at || x.added)); });
  if (Object.keys(LIVE).length) console.log('[note] pages that calculate by themselves, compared after a press of Calculate on both sides: ' + Object.keys(LIVE).join(' '));
  if (EXPORTS.sum()) console.log('[note] files the pages make themselves, compared: ' + EXPORTS.sum());
  if (Object.keys(sizeOnly).length) console.log('[note] charts drawn at another width (up to 12 %): ' + Object.keys(sizeOnly).join(' '));
  if (Object.keys(empty).length) console.log('[note] pages without a report in their last state: ' + Object.keys(empty).join(' '));
  if (FORMS['menu hidden'] < FORMS.pages) bad.push({ route: '(tool)', sys: '', step: 'menu hidden', at: 'not looked at on ' + (FORMS.pages - FORMS['menu hidden']) + ' pages', old: null, new: null });
  console.log('[note] ' + TABS.sum(FORMS.own) + (FORMS.folds ? '; folds opened: ' + FORMS.folds : ''));
  console.log('[note] looked at once more in other forms, in both unit systems together: menu hidden ' + FORMS['menu hidden'] + ' of ' + FORMS.pages + ', help open ' + (FORMS['help open'] ? FORMS['help open'] + ' of ' + FORMS.pages : 'none (this page has no help panel)'));
  console.log(bad.length ? '[FAIL] ' + bad.length + ' differences on ' + Object.keys(by).length + ' of ' + pages + ' pages' : '[ok] ' + pages + ' pages, ' + states + ' states, ' + rows + ' report rows: old and new are equal');
  return bad.length ? 1 : 0;
}
// The new page alone in other forms: every tab open in turn, menu hidden, help open. The report must be the one of the old page.
const CASES = require('./tests/_ui63-cases.js');
const FORMS = { pages: 0, own: {}, folds: 0, 'menu hidden': 0, 'help open': 0 };      // how often each form was really looked at: a form that was left out is said
// Both clocks go on together and the old page is read again each time: a report carries its time, and a running test goes on.
async function variants(S, route, sys, check, advance, fault) {
  FORMS.pages++; const s = S[1], both = (L, f) => Promise.all(L.map(f)), p = s.page, W = p.viewportSize(), on = async (ms) => { await both(S, (x) => advance(x, ms)); };
  const look = async (name) => { await on(250); const [A, B] = await readBoth(S, route, advance); delete A.state; delete B.state; check(route, sys, name, A, B, true); };
  // the tabs the page draws itself, with their Calculate buttons
  const O = await TABS.walk(S.map((x) => x.page), route, on, async (name) => { if (!((CASES[route] || {}).skip || []).includes('calc') && name !== 'folds open') { await both(S, (x) => x.page.evaluate(doStep, { step: 'calc' })); await on(150); } await look('tab ' + name); });
  FORMS.own[route] = Math.max(FORMS.own[route] || 0, O.n); FORMS.folds += O.folds; O.bad.forEach((t) => fault({ route, sys, step: 'tabs', at: t, old: null, new: null }));
  const tabs = await p.evaluate(() => (window.WTS_panes && window.WTS_panes.list ? window.WTS_panes.list().map((l) => ({ key: l.key, ids: l.ids, now: l.id })) : []));
  for (const l of tabs) for (const id of l.ids) {      // on both pages: since 6.5 the old one may have the same tabs; oldTabs of a case names those of an older form
    const old = (CASES[route] || {}).oldTabs; if (old) await S[0].page.evaluate((i) => { const b = document.getElementById(i); if (b) b.click(); }, typeof old === 'string' ? old + id : old[id] || '-');
    await Promise.all(S.map((x) => x.page.evaluate(([k, i]) => { const P = window.WTS_panes, h = P && P.list ? P.list().find((q) => q.key === k && q.ids.indexOf(i) >= 0) : null; if (h) P.open(k, i); }, [l.key, id]))); await look('tab ' + l.key + ' ' + id);
  }
  // the menu hidden: the window is made narrower by the menu, so the page column has the width of the old page and the charts can be compared
  const menu = await p.evaluate(() => (window.WTS_sidebar && window.WTS_sidebar.ready && window.WTS_sidebar.ready() ? document.getElementById('sidebar').offsetWidth : 0));
  if (menu) { FORMS['menu hidden']++; await p.evaluate(() => window.WTS_sidebar.hide()); await p.setViewportSize({ width: W.width - menu, height: W.height }); await look('menu hidden'); await p.setViewportSize(W); await p.evaluate(() => window.WTS_sidebar.show()); await on(250); }
  if (await p.evaluate(() => !!(window.WTS_help && window.WTS_help.dock))) { FORMS['help open']++; await p.evaluate(() => window.WTS_help.openCurrent()); await on(250); await look('help open'); await p.evaluate(() => window.WTS_help.dock.close()); await on(250); }
}

async function writeOrder(route) {
  const pw = P.loadPlaywright(), srv = await P.startServer({ pageHtml: fs.readFileSync(arg('--old'), 'utf8') }), b = await P.launch(pw);
  try {
    const s = await P.freshSession(b, { base: srv.base, viewport: { width: 1440, height: 900 }, clock: CLOCK, seed: SEED }); await P.navTo(s, route);
    const T = await s.page.evaluate(() => {
      const root = document.getElementById('pgBody'), out = [], by = new Map(), title = (b) => { const e = b && b.querySelector('.card-title,.rbox-title'); return e && e.closest('.card,.rbox') === b ? e : null; };
      root.querySelectorAll('.fg-item,table').forEach((f) => {
        if (f.closest('.rp-skip') || f.closest('[id$="_res"]') || (!f.matches('table') && f.closest('table'))) return;
        const c = f.querySelector('input,select,textarea'); let b = f.closest('.card,.rbox'); while (b && root.contains(b) && !title(b)) b = b.parentElement && b.parentElement.closest('.card,.rbox');
        if (!c || !b || !title(b)) return;
        if (!by.has(b)) { const x = title(b).cloneNode(true); x.querySelectorAll('button,input,select,textarea,script,style,.wts-help-icon').forEach((n) => n.remove()); const o = { title: x.textContent.replace(/\s+/g, ' ').trim(), ids: [] }; by.set(b, o); out.push(o); }
        if (!f.matches('table') && c.id) by.get(b).ids.push(c.id);
      });
      return out;
    });
    console.log('(window.WTS_rpOrder = window.WTS_rpOrder || {}).' + route + ' = ' + JSON.stringify(T).replace(/"(title|ids)":/g, '$1:').replace(/'/g, '\\u0027').replace(/"/g, "'") + ';'); await s.close();
  } finally { await b.close(); await srv.close(); }
  return 0;
}

(async () => {
  let code = 0;
  if (flag('--list')) { const h = fs.readFileSync(path.join(P.ROOT, P.PAGE), 'utf8'); console.log((h.match(/data-p="[a-z0-9_]+"/g) || []).length + ' buttons in the markup; the plug-in pages come at run time'); }
  else if (arg('--write-order')) code = await writeOrder(arg('--write-order'));
  else if (flag('--compare')) code = await compare();
  else if (['--layout', '--keys', '--tasks', '--access', '--app'].some(flag)) { const F = require('./ui-check-forms.js')({ arg, flag, SEED, doStep, routesOf }); for (const k of ['layout', 'keys', 'tasks', 'access', 'app']) if (flag('--' + k)) code = (await F[k]()) || code; }
  else { console.log('usage: node prism-build/ui-check.js --layout | --keys | --tasks | --access | --app | --compare --old <old html> [--route a,b] | --write-order <route> --old <old html>'); code = 2; }
  process.exit(code);
})().catch((e) => { console.error('[ui-check] ' + (e.stack || e)); process.exit(1); });
