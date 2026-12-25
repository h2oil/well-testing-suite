// prism-build/ui-check-tabs.js — the tabs a page draws itself, for every part of ui-check.js (docs/UI-PLAN.md 8.1 to 8.4).
// The kit knows its own lists (WTS_panes.list). A page that still has its old form has tabs, steps or views of its own: [role=tablist], .tabs, and what
// tests/_ui63-cases.js names as `lists` for a route. walk() opens every one of them in turn, on one page or on the old and the new one together,
// with the lists that only come with a tab, and at the end once all folds of the page. `tabs` in _ui63-cases.js is the least number of a route:
// when fewer were opened, the run fails. `kit: true` = the page has the tabs of the kit now, so those of the old page have no partner to compare.
'use strict';
const CASES = require('./tests/_ui63-cases.js');

// in the page: the lists that can be seen now, [{key, now, tabs: [label], off}]; with o.press the tab o.press = [key, index] is opened instead
function lists(o) {
  const g = document.getElementById('pgBody'), vis = (e) => e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden' && !e.closest('.wts-pane-off,[data-pane-off]'), text = (e) => (e.textContent.replace(/[✓⚠✗●①-⑳▸▾]/g, '').replace(/\s+/g, ' ').trim() || e.title || e.id).slice(0, 40), out = [], used = {};
  const L = [...g.querySelectorAll('[role=tablist],.tabs' + (o.extra ? ',' + o.extra : ''))].filter((l) => vis(l) && !l.matches('.wts-tabs') && !l.querySelector('[data-wts-tab]'));
  for (const l of L) {
    if (L.some((x) => x !== l && l.contains(x))) continue;
    const b = [...l.querySelectorAll('button,[role=tab]')].filter(vis), own = b.filter((x) => x.matches('[role=tab],.tab-btn')), step = b.filter((x) => x.matches('[data-step],[aria-current]')), t = own.length ? own : step.length > 1 ? step : b;      // steps: without the example buttons that stand in the same line
    if (t.length < 2) continue;
    let key = l.id || text(t[0]); used[key] = (used[key] || 0) + 1; if (used[key] > 1) key += ' ' + used[key];
    const off = (x) => !!x.disabled || x.getAttribute('aria-disabled') === 'true';
    if (o.press) { if (key !== o.press[0]) continue; const x = t[o.press[1]]; if (!x || off(x)) return false; x.click(); return true; }
    out.push({ key, now: t.findIndex((x) => x.getAttribute('aria-selected') === 'true' || x.getAttribute('aria-current') || x.classList.contains('active')), tabs: t.map(text), off: t.map(off) });
  }
  return o.press ? false : out;
}
// all folds open, or as they were: → how many
function folds(on) {
  const g = document.getElementById('pgBody'), vis = (e) => e.getClientRects().length > 0;
  if (!on) { const l = window.__folds || []; window.__folds = null; l.forEach((e) => { if (e.localName === 'details') e.open = false; else if (e.isConnected && e.checked) e.click(); }); return l.length; }
  const l = [...g.querySelectorAll('input[type=checkbox]')].filter((e) => vis(e) && !e.checked && !e.disabled && e.parentElement.textContent.trim() === 'Open'); l.forEach((e) => e.click());
  for (let k = 0; k < 3; k++) g.querySelectorAll('details:not([open])').forEach((e) => { if (e.closest('.wts-menu,.wsb-menu,[id$=_export]') || e.matches('.wsb-menu,[id$=_export]') || !vis(e)) return; e.open = true; l.push(e); });      // not the menus that are made as a fold
  window.__folds = l; return l.length;
}

// pages: one page or [old, new]; wait(ms) lets time pass on all of them; visit(name) looks at the page. → {n: tabs opened, bad: [text]}
async function walk(pages, route, wait, visit) {
  const C = CASES[route] || {}, extra = C.lists || '', seen = new Set(), out = { n: 0, bad: [], names: [], folds: 0 };
  const all = (f, a) => Promise.all(pages.map((p) => p.evaluate(f, a))), names = (a) => JSON.stringify(a.map((l) => l.tabs)), press = (key, i) => all(lists, { extra, press: [key, i] });
  const level = async (path, depth) => {
    const A = await all(lists, { extra }); if (A.length > 1 && !C.kit && names(A[0]) !== names(A[1])) out.bad.push((path || 'page') + ': the old page has the tabs ' + names(A[0]).slice(0, 200) + ', the new one ' + names(A[1]).slice(0, 200));
    for (const l of A[A.length - 1]) {
      if (seen.has(l.key)) continue; seen.add(l.key);
      for (let i = 0; i < l.tabs.length; i++) {
        if (i === l.now || l.off[i]) continue; const name = (path ? path + ' / ' : '') + l.tabs[i]; if ((await press(l.key, i)).includes(false)) { out.bad.push(name + ' did not open'); continue; }
        out.n++; out.names.push(name); await wait(C.tabWait || 120); await visit(name); if (depth < 3) await level(name, depth + 1);
      }
      if (l.now >= 0) { await press(l.key, l.now); await wait(60); }
    }
  };
  await level('', 1);
  const F = await all(folds, true); if (F.length > 1 && !C.kit && F[0] !== F[1]) out.bad.push('folds: the old page has ' + F[0] + ', the new one ' + F[1]);
  if (F[F.length - 1]) { out.folds = F[F.length - 1]; await wait(120); await visit('folds open'); await level('folds open', 2); } await all(folds, false); if (out.folds) await wait(60);
  if (out.n < (C.tabs || 0) && (pages[0].viewportSize ? pages[0].viewportSize().width : 1440) >= (C.tabsFrom || 0)) out.bad.push('only ' + out.n + ' tabs of the page were opened, it has ' + C.tabs);
  return out;
}
const sum = (N) => { const k = Object.keys(N).filter((r) => N[r]); return k.length ? 'tabs the pages draw themselves, opened: ' + k.map((r) => r + ' ' + N[r]).join(', ') : 'no page of this run has tabs of its own'; };
module.exports = { walk, sum };
