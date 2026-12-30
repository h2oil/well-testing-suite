
// ═══════════════════════════════════════════════════════════════════════
// Round-6 (feature layer) — auto-injected
//   • 29-ui-kit          (bars, strips, tabs and panes, menus, folds, messages, left menu, header rows, take from)
//   • 28-help-tooltips   (ⓘ hover-help on every tagged input + 61 entries)
//   • 29-project-save    (.h2oilproj project file save/load across modules)
//   • 29-multiwell       (multi-well projects, well switcher, comparison, read-only snapshots)
//   • 30-quick-report    (one-click cross-suite PDF report)
//   • 50-a11y            (keyboard navigation, ARIA names, live regions, decimal comma)
// ═══════════════════════════════════════════════════════════════════════

// ═══════════════════════════════════════════════════════════════════════
// ─── BEGIN 29-ui-kit ───────────────────────────────────────────
// ═══════════════════════════════════════════════════════════════════════
// prism-build/29-ui-kit.js — the shared page kit (release 6.3, docs/UI-PLAN.md section 3; the trial code it comes from: docs/ui63/).
// Round 6, first in the FILES list. No CSS in here: the rules stand at the end of the main style sheet of the host page (UI63:START … END).
//
//   WTS_ui        strip · committed · settle · refuse · stale · staleWhy · answers · layout · bar · text · menu · rows · closeMenus · more ·
//                 seg · slide · fold · room · refit · note · clear · done · ask · say · take · num · asSet · markOnPress
//   WTS_panes     tabs and their panes (root, options); .register .changed .reveal .list .open
//   WTS_sidebar   the left menu shown or hidden: hide show pop hold state (needs #navHideBtn and #navOpenBtn in the page)
//   WTS_header    items page rows only table saveState (the mark in Save) openUnits hint
//   WTS_takeFrom  register menu
//
// Rules: a closed pane stays in the page with height 0 (class wts-pane-off, inert, aria-hidden), so the report and the autosave read it as before.
// One listener per event on `document` for the whole kit; what is no longer on the page is forgotten at the next page. No timer runs on: one
// second after the last storage write the mark in Save is looked at once. Works without document, ResizeObserver, MutationObserver and `inert`.
(function () {
  'use strict';
  var G = (typeof window !== 'undefined') ? window : globalThis, D = G.document || null;
  var HAS = !!(D && typeof D.addEventListener === 'function' && typeof D.querySelector === 'function' && D.body);
  function mk(t, c, h) { var e = D.createElement(t); if (c) e.className = c; if (h != null) e.innerHTML = h; return e; }
  function $(i) { return D && D.getElementById ? D.getElementById(i) : null; }
  function ls(k, v) {                                  // device preferences
    try { if (v === undefined) return G.localStorage.getItem(k); if (typeof WTS_lsSet === 'function') WTS_lsSet(k, v, { raw: true }); else G.localStorage.setItem(k, v); } catch (e) { /* storage blocked */ }   /* ls-raw: fallback */
    return null;
  }
  // Inside an event of the page body a tagged field's .value is the STORED unit (22-units); the kit always works with what is on the screen.
  function units() { var U = G.WTS_units; return U && U.entryNow ? U : null; }
  function shown(e) { var U = units(); return U ? U.entryNow(e).v : String(e.value); }
  function memo(e) { var U = units(); return U ? U.entryNow(e).memo : null; }
  function put(e, v) { var U = units(); if (U) U.typeInto(e, v); else e.value = v; }                      // the shown text; the exact stored value is forgotten
  var mine = 0;                                        // > 0 while the kit itself sends an event: a strip does not take it for typing
  function fire(e, t) { mine++; try { e.dispatchEvent(new CustomEvent(t, { bubbles: true, detail: { user: true } })); } finally { mine--; } }   // user: a person did it ("taken from" marks)
  // gives a field its value b = {v, memo} back, exact to the last stored digit, with one 'input' (both: also a 'change')
  function giveBack(e, b, both) { var U = units(); mine++; try { if (U) U.entryBack(e, !!both, b); else if (b) { e.value = b.v; e.dispatchEvent(new Event('input', { bubbles: true })); if (both) e.dispatchEvent(new Event('change', { bubbles: true })); } } finally { mine--; } }
  function quiet(e, b) { put(e, b.v); if (units()) e.__wts_memo = b.memo || null; }                       // the same without an event: the fields for the length of one call (asSet)
  function css(e, k, v) { if (e && e.style && e.style.setProperty) { if (v === null) e.style.removeProperty(k); else e.style.setProperty(k, v); } }
  function mq(q) { try { return !!(G.matchMedia && G.matchMedia(q).matches); } catch (e) { return false; } }
  function cs(e) { return typeof G.getComputedStyle === 'function' ? G.getComputedStyle(e) || {} : {}; }
  function each(l, f) { [].forEach.call(l || [], f); }
  // Without real sizes (test harness, smoke stub) nothing is measured: the page column counts as wide unless a test gives .main a width in px.
  function real(e) { if (e && e.style && /px$/.test(e.style.width || '')) return true; var m = MAIN(), h = D.querySelector('.page-header'); return !!(m && h && m.clientWidth && m.offsetHeight > h.offsetHeight); }
  function route() { var b = D.querySelector('#sidebar .nav-btn.active[data-p]'); return b ? b.getAttribute('data-p') : ''; }
  function num(s) { return G.WTS_numFormat && WTS_numFormat.decimalComma && WTS_numFormat.decimalComma() && /^[-+]?\d*\.\d+$/.test(s) ? s.replace('.', ',') : s; }   // numbers the kit writes as text follow 1,5
  function MAIN() { return HAS ? D.querySelector('.main') : null; }
  function inp(c) { return c.matches('input,select') ? c : c.querySelector('input,select'); }
  function here(e) { return e.isConnected !== false; }


  // ── panes ────────────────────────────────────────────────────────────
  var SETS = [];                                       // every list of tabs that is on the page, outermost first
  function mark(el, key, off) {                       // an element may belong to two sets (tab and sub-tab): closed when any set closes it
    var m = el.__wtsOff || (el.__wtsOff = {}); m[key] = off ? 1 : 0;
    var any = Object.keys(m).some(function (k) { return m[k]; });
    if (el.classList.contains('wts-pane-off') !== any) el.classList.toggle('wts-pane-off', any);
    if (any) { if (!el.hasAttribute('inert')) { el.setAttribute('inert', ''); el.setAttribute('aria-hidden', 'true'); } } else if (el.hasAttribute('inert')) { el.removeAttribute('inert'); el.removeAttribute('aria-hidden'); }
  }
  function inList(list, tab) {                       // a tab that gets the focus, or is the open one, does not stand under the ‹ › of its list
    var a = tab.getBoundingClientRect(), b = list.getBoundingClientRect(); if (!a.width || list.scrollWidth <= list.clientWidth + 1) return;
    if (a.right > b.right - 36) list.scrollLeft += a.right - b.right + 36; else if (a.left < b.left + 36) list.scrollLeft -= b.left + 36 - a.left; list.__slide();
  }
  function slide(list) {                              // a list longer than its box: ‹ › slide it by one box, out of the Tab order
    if (!list.querySelector('.wts-tabs-n')) [['is-prev', '‹', -1], ['', '›', 1]].forEach(function (x) {
      var b = mk('button', 'wts-tabs-n ' + x[0], x[1]); b.type = 'button'; b.tabIndex = -1; b.setAttribute('aria-hidden', 'true'); b.setAttribute('aria-label', x[2] < 0 ? 'Show the tabs before' : 'Show the next tabs'); b.setAttribute('data-rp-nosnap', '');
      b.addEventListener('click', function () { list.scrollLeft += x[2] * (list.clientWidth - 70); }); if (x[2] < 0) list.insertBefore(b, list.firstChild); else list.appendChild(b); });
    function see() { var r = list.scrollWidth - list.clientWidth; list.classList.toggle('has-prev', r > 4 && list.scrollLeft > 4); list.classList.toggle('has-next', r > 4 && r - list.scrollLeft > 4); }
    if (!list.__slide) { list.__slide = function () { if (!HELD) see(); }; list.addEventListener('scroll', see, { passive: true }); } if (!HELD) see();
  }
  function intoSight(list, t) { var a = (t.offsetParent === list ? t.offsetLeft : t.offsetLeft - list.offsetLeft) - 38, z = a + t.offsetWidth + 76; if (list.scrollLeft > a) list.scrollLeft = a; else if (list.scrollLeft + list.clientWidth < z) list.scrollLeft = z - list.clientWidth; }
  function PANES(root, o) {
    var key = o.key, attr = o.attr || 'data-wts-pane', tabs = o.tabs, cur = null, at = {}, P = { root: root, key: key, attr: attr, sub: !!o.sub }, own = tabs[0] && !tabs[0].el;
    var list = own ? mk('div', 'wts-tabs' + (o.sub ? ' wts-tabs--sub' : '')) : tabs[0].el.parentNode; P.list = list;
    list.setAttribute('role', 'tablist'); list.setAttribute('aria-label', o.label || 'Views'); list.setAttribute('data-rp-nosnap', '');
    tabs.forEach(function (t) {                       // {id, label, title, help, when, why, el}: el = a button that is there already; its ids and data marks stay
      var b = t.el; if (!b) { b = t.el = mk('button', 'wts-tab', '<span class="wts-tab-l"></span>'); b.type = 'button'; b.firstChild.textContent = t.label; b.id = 'wts_t_' + key + '_' + t.id; list.appendChild(b); } else b.classList.add('wts-tab');
      b.setAttribute('role', 'tab'); b.setAttribute('data-wts-tab', t.id); if (t.help) b.setAttribute('data-help', t.help); if (t.title) b.title = t.title; t.tip = b.title;
    });
    if (own) o.host.insertBefore(list, o.host.firstChild);
    var panel = o.panel || (o.sub ? null : root.querySelector('.wts-body')); if (panel) panel.setAttribute('role', 'tabpanel');
    function usable(t) { return !t.when || t.when(); }
    function has(el, id) { return (' ' + (el.getAttribute(attr) || '') + ' ').indexOf(' ' + id + ' ') >= 0; }
    P.id = function () { return cur; }; P.ids = function () { return tabs.filter(usable).map(function (t) { return t.id; }); }; P.idOf = function (el) { return (el.getAttribute(attr) || '').split(/\s+/); };
    P.refresh = function () {
      tabs.forEach(function (t) { var ok = usable(t); t.el.setAttribute('aria-disabled', ok ? 'false' : 'true'); t.el.title = ok ? t.tip : t.why || ''; var on = t.id === cur; t.el.setAttribute('aria-selected', on ? 'true' : 'false'); t.el.setAttribute('tabindex', on ? '0' : '-1'); if (on && panel) panel.setAttribute('aria-labelledby', t.el.id); });
      [].forEach.call(root.querySelectorAll('[' + attr + ']'), function (el) { mark(el, key, !has(el, cur)); });
    };
    P.open = function (id, opt) {
      var t = tabs.filter(function (x) { return x.id === id && usable(x); })[0] || tabs.filter(usable)[0]; if (!t) return false;
      var prev = cur, b = $('pgBody'); if (!o.sub && prev && b) at[prev] = b.scrollTop;
      cur = t.id; P.refresh(); if (HELD) HLIST.push([list, t.el]); else { intoSight(list, t.el); if (list.__slide) list.__slide(); }
      if (o.remember !== false && !(opt && opt.quiet)) ls('wtspref_tab_' + key, cur);
      if (prev !== cur) { LAYOUT(); if (!o.sub && prev && b) b.scrollTop = at[cur] || 0; if (o.onOpen) o.onOpen(cur, prev, P); told({ route: route(), key: key, id: cur, prev: prev }); }
      return true;
    };
    P.mark = function (id, st, why) { tabs.forEach(function (t) { if (t.id !== id || t.mk === (st || '') + (why || '')) return; t.mk = (st || '') + (why || ''); t.mkS = st || null; t.mkW = why || ''; var d = t.el.querySelector('.wts-mk'), h = t.el.querySelector('.wts-vh'); if (d) d.remove(); if (h) h.remove(); if (!st) return; d = mk('span', 'wts-mk is-' + st, { ok: '✓', warn: '⚠', bad: '✗' }[st]); d.setAttribute('aria-hidden', 'true'); t.el.insertBefore(d, t.el.firstChild); h = mk('span', 'wts-vh'); h.textContent = ', ' + (why || { ok: 'done', warn: 'needs a look', bad: 'not right' }[st]); t.el.appendChild(h); }); fit(list); };
    P.marked = function (id) { var t = tabs.filter(function (x) { return x.id === id; })[0] || {}; return { st: t.mkS || null, why: t.mkW || '' }; };
    P.badge = function (id, n) { tabs.forEach(function (t) { if (t.id !== id || (t.n || 0) === (n || 0)) return; t.n = n; var d = t.el.querySelector('.wts-n'); if (!n) { if (d) d.remove(); return; } if (!d) { d = mk('span', 'wts-n'); t.el.insertBefore(d, t.el.querySelector('.wts-vh')); } d.textContent = n; }); fit(list); };       // things that need a look; none = no number
    P.name = function (id) { var t = tabs.filter(function (x) { return x.id === id; })[0]; return t ? t.label || t.el.textContent.trim() : ''; };
    P.paneOf = function (el) { var e = el.closest('[' + attr + ']'); while (e && !root.contains(e)) e = null; return e ? P.idOf(e)[0] : null; };
    list.addEventListener('click', function (e) { var b = e.target.closest('.wts-tab'); if (!b || !list.contains(b)) return; if (b.getAttribute('aria-disabled') === 'true') { DONE(b.title); return; } P.open(b.getAttribute('data-wts-tab')); });
    if (G.MutationObserver) { P._mo = new G.MutationObserver(function () { P.refresh(); }); P._mo.observe(root, { childList: true, subtree: true }); }
    P.destroy = function () { if (P._mo) P._mo.disconnect(); if (SETS.indexOf(P) >= 0) SETS.splice(SETS.indexOf(P), 1); [].forEach.call(root.querySelectorAll('[' + attr + ']'), function (el) { mark(el, key, false); }); if (own) list.remove(); };      // its closed panes open again, its own buttons go: a list with other tabs can take its place
    TIDY(); SETS.push(P); slide(list);
    P.open(o.first || (o.remember !== false && ls('wtspref_tab_' + key)) || o.start || tabs[0].id, { quiet: true });      // first = a jump from another place; then the remembered one; then start
    return P;
  }
  PANES.register = function (r) { r.sub = !!r.sub; SETS.push(r); return r; };      // a list with its own switch: {key, root, attr?, id(), idOf(el) → [ids] or null, open(id)}
  PANES.changed = function (key, id, prev) { LAYOUT(); told({ route: route(), key: key, id: id, prev: prev }); };
  PANES.reveal = function (el, opt) {                  // opens every tab, sub-tab and fold around el, outermost first; scrolls the page body only
    opt = opt || {}; if (el.dispatchEvent) el.dispatchEvent(new CustomEvent('wts:reveal', { bubbles: true }));      // a page that hides a field by its state (the item is out) shows it now
    var chain = [], had = D.activeElement === el; for (var e = el; e && e.nodeType === 1; e = e.parentElement) chain.unshift(e);
    chain.forEach(function (e) {
      SETS.forEach(function (s) { if (!s.root.contains(e) || (s.attr && !e.hasAttribute(s.attr))) return; var ids = s.idOf(e); if (ids && ids.length && ids.indexOf(s.id()) < 0) s.open(ids[0]); });
      if (e.classList.contains('wts-fold-p') && e.__fold) e.__fold.open(true);
      if (e.classList.contains('wts-cell') && e.parentNode.__openCell && !e.__ph && el !== e && el.closest('.fg-item.wts-pane-off')) e.parentNode.__openCell(e, true);      // the second field of a strip cell
      if (e.localName === 'details' && !e.hasAttribute('open')) { var sm = e.querySelector('summary'); if (!sm || !sm.contains(el)) e.setAttribute('open', ''); }
      if (e.hasAttribute('data-pane-off')) { var st = e.parentElement.previousElementSibling, tb = st && st.querySelectorAll('.tab-btn')[+e.getAttribute('data-pane')]; if (tb) tb.click(); }      // a tab the host draws itself (__tabOpen)
    });
    if (had && D.activeElement !== el) el.focus({ preventScroll: true });      // opening a cell puts the focus on its first field
    place(el); settled(el);
    if (opt.focus && el.focus) { el.focus({ preventScroll: true }); if (el.select) try { el.select(); } catch (x) {} }
    if (opt.ring) { el.classList.add('wts-ring'); D.addEventListener('pointerdown', function f() { el.classList.remove('wts-ring'); D.removeEventListener('pointerdown', f, true); }, true); }
  };
  // for the search box, ui-check and jumps from outside: the lists on the page now, and one of them opened by its key
  PANES.list = function () { TIDY(); return SETS.filter(function (s) { return here(s.root); }).map(function (s) { return { key: s.key, id: s.id(), sub: !!s.sub, ids: s.ids ? (typeof s.ids === 'function' ? s.ids() : s.ids) : [] }; }); };
  PANES.where = function (el) {                        // the name of the tab an element stands in, for the search box; '' = on every tab, or the page has none
    var own = el.closest('[data-pane-label]'); if (own) return own.getAttribute('data-pane-label');
    var s = SETS.filter(function (x) { return !x.sub && x.name && x.attr && here(x.root) && x.root.contains(el); })[0], e = s && el.closest('[' + s.attr + ']'); return e && s.root.contains(e) ? s.name(s.idOf(e)[0]) : '';
  };
  PANES.open = function (key, id) { var s = SETS.filter(function (x) { return x.key === key && here(x.root); })[0]; return s ? s.open(id) : false; };
  // A tab that was opened just now gets its heights in the next frame (plots, lists that slide): the place is looked at once more when they stand, unless someone has moved on
  function settled(el) { var raf = G.requestAnimationFrame; if (typeof raf !== 'function') return; raf(function () { raf(function () { if (here(el) && el.getClientRects().length) place(el); }); }); }
  function place(el) {                                 // brings el into the free area: between the top that stays in view and the lower edge of the page or the help sheet
    var b = $('pgBody'), B = b.getBoundingClientRect(), f = fixed(b), sh = D.querySelector('.is-sheet'), top = B.top + (f ? f.offsetHeight : 0), low = sh && sh.getClientRects().length ? sh.getBoundingClientRect().top : B.bottom, r = el.getBoundingClientRect();
    // first the boxes inside the page that slide by themselves (the fields of Nodal Analysis in a low window), from the inside out
    for (var e = el.parentElement; e && e !== b && b.contains(e); e = e.parentElement) {
      if (e.scrollHeight <= e.clientHeight + 1 || !/auto|scroll/.test(cs(e).overflowY || '')) continue;
      var q = e.getBoundingClientRect(), end = Math.min(q.bottom, Math.max(q.top + 60, low)); if (r.top < q.top + 4 || r.bottom > end - 4) { e.scrollTop += r.top - q.top - Math.max(8, (end - q.top - r.height) / 3); r = el.getBoundingClientRect(); }
    }
    if (r.top < top + 4 || r.bottom > low - 4) b.scrollTop += r.top - top - Math.max(8, (low - top - r.height) / 3);
  }

  // ── menus: one open at a time in the whole app ───────────────────────
  var MENUS = [];
  function closeMenus(but) { MENUS.forEach(function (m) { if (m !== but) m.close(); }); }
  function back(btn) { var b = btn.getClientRects().length || !$('pgMoreBtn') || !$('pgMoreBtn').getClientRects().length ? btn : $('pgMoreBtn'); b.focus({ preventScroll: true }); }      // the button is not on the screen in the narrow header: the focus goes to its ⋯
  // a panel never leaves the window at its sides, whichever edge it hangs on (a list that opens to the right on a phone)
  function inside(p) { if (!p.style) return; p.style.marginLeft = p.style.marginRight = ''; if (/^(static|relative)$/.test(cs(p).position || '')) return; var r = p.getBoundingClientRect(), W = (D.documentElement && D.documentElement.clientWidth) || G.innerWidth || 0; if (!r.width || !W) return; var d = r.right > W - 8 ? r.right - W + 8 : r.left < 8 ? r.left - 8 : 0; if (r.left - d < 8) d = r.left - 8; if (!d) return; if (cs(p).left !== 'auto' && p.classList.contains('wts-p--l')) p.style.marginLeft = -d + 'px'; else p.style.marginRight = d + 'px'; }
  // A menu longer than the room under its button gets the height that is there and slides inside; where there is little room it opens upwards, up to the top edge of the page body.
  function tall(b, p) {
    if (!p.style || !b.getBoundingClientRect) return; if (p.__tall) { ['top', 'bottom', 'maxHeight'].forEach(function (k) { p.style[k] = ''; }); p.__tall = false; } if (/^(static|relative|fixed)$/.test(cs(p).position || '')) return;      // a fixed one has a place of its own (the menu of the well)
    var r = p.getBoundingClientRect(), q = b.getBoundingClientRect(), H = G.innerHeight || 0, body = $('pgBody'), up, low = H - 8 - r.top; if (!r.height || !H || r.bottom <= H - 6) return;
    up = q.top - 8 - (body && body.contains(b) ? Math.max(0, body.getBoundingClientRect().top) : 0);
    p.__tall = true; if (up > low && low < 260) { p.style.top = 'auto'; p.style.bottom = 'calc(100% + 6px)'; p.style.maxHeight = Math.floor(up) + 'px'; } else p.style.maxHeight = Math.max(120, Math.floor(low)) + 'px';
  }
  function MENU(btn, panel, o) {
    o = o || {}; var M = { btn: btn, panel: panel };
    function isOpen() { return o.isOpen ? o.isOpen() : !panel.hidden; }
    function show(on) { if (o.show) o.show(on); else panel.hidden = !on; btn.setAttribute('aria-expanded', on ? 'true' : 'false'); }
    btn.setAttribute('aria-haspopup', o.group ? 'dialog' : 'menu'); btn.setAttribute('aria-expanded', 'false'); if (!o.show) panel.hidden = true; if (!o.group) panel.setAttribute('role', 'menu'); if (btn.parentNode) btn.parentNode.__menu = M; M.isOpen = isOpen; M.rows = o.rows;
    function items() { return [].filter.call(panel.querySelectorAll('button:not(:disabled),select,input,a[href]'), function (x) { return x.getClientRects().length; }); }
    M.close = function () { if (!isOpen()) return; var inside = panel.contains(D.activeElement); show(false); if (inside) back(btn); if (o.onClose) o.onClose(); };
    M.open = function (kb) { closeMenus(M); if (o.rows || btn.classList.contains('wts-more')) ROWS(panel, moreRows(btn).concat(o.rows ? o.rows() : []), M); show(true); if (o.onOpen) o.onOpen(); inside(panel); tall(btn, panel); if (kb) { var f = items()[0]; if (f) f.focus(); } };
    btn.addEventListener('click', function (e) { if (isOpen()) M.close(); else M.open(e.detail === 0); });      // the press goes on up: a page that waits for its end (a held repaint, a drag) hears it
    btn.addEventListener('keydown', function (e) { if (e.key === 'ArrowDown' && !isOpen()) { e.preventDefault(); M.open(true); } });
    if (o.pick) panel.addEventListener('click', function (e) { var r = e.target && e.target.closest ? e.target.closest(o.pick) : null; if (r && !r.hasAttribute('data-stay') && r.getAttribute('aria-disabled') !== 'true' && r.parentNode.getAttribute('data-role') !== 'items') M.close(); }, true);      // 'items' (cloud): such a row opens its own list in the panel      // rows that stand in the page: the menu goes first, then the row does its work
    panel.addEventListener('keydown', function (e) {
      if (e.defaultPrevented || !isOpen()) return;      // a panel that lies open inside the narrow header: that one answers
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); M.close(); back(btn); return; }
      if (e.key === 'Tab') { if (!o.group) { M.close(); return; } var a = items(), k0 = a.indexOf(D.activeElement); if (k0 === (e.shiftKey ? 0 : a.length - 1)) M.close(); return; }      // out of the panel: it closes, the focus goes on from the button
      if (!/^Arrow(Up|Down)$|^Home$|^End$/.test(e.key) || /^(SELECT|INPUT)$/.test(e.target.tagName)) return;
      var it = items(), k = it.indexOf(D.activeElement); e.preventDefault();
      var n = e.key === 'Home' ? 0 : e.key === 'End' ? it.length - 1 : (k + (e.key === 'ArrowDown' ? 1 : -1) + it.length) % it.length; if (it[n]) it[n].focus();
    });
    MENUS.push(M); return M;
  }
  function ROWS(panel, rows, M) {
    panel.textContent = '';
    rows.forEach(function (r) {
      if (!r) return; if (r.sep) { if (panel.lastChild && panel.lastChild.tagName !== 'HR') panel.appendChild(mk('hr', 'wts-sep')); return; } if (r.head) { var h = mk('div', 'wts-h'); h.textContent = r.head; panel.appendChild(h); return; }
      var b = mk('button', 'wts-row', '<span></span><small></small>'); b.type = 'button'; b.setAttribute('role', r.checked == null ? 'menuitem' : 'menuitemcheckbox'); if (r.checked != null) b.setAttribute('aria-checked', r.checked ? 'true' : 'false');
      if (r.id) b.setAttribute('data-act', r.id); if (r.view) b.setAttribute('data-rp-nosnap', ''); if (r.stay) b.setAttribute('data-stay', ''); b.firstChild.textContent = (r.checked ? '✓ ' : '') + r.label; b.lastChild.textContent = r.why || r.hint || ''; if (r.title) b.title = r.title; if (r.why) b.setAttribute('aria-disabled', 'true');      // greyed, but the arrows reach it and the reason stands in the row
      b.addEventListener('click', function (e) { if (r.why) { e.stopPropagation(); return; } if (!r.stay) { M.close(); if (r.run) r.run(b); return; } var n = [].indexOf.call(panel.children, b); if (r.run) r.run(b); M.open(false); if (panel.children[n] && panel.children[n].focus) panel.children[n].focus(); }); panel.appendChild(b);
    });
    if (panel.lastChild && panel.lastChild.tagName === 'HR') panel.lastChild.remove();      // no line under the last row
  }

  // ── switch: choose one of two to five ────────────────────────────────
  function SEG(host, o) {
    o = Object.assign({}, o);                              // {label, items:[{id, label, title, why}], value, onPick, small, short: true = in a narrow bar the same choice is a ▾ list}
    var s = mk('span', 'wts-seg' + (o.small ? ' wts-seg--in' : '')), S = { el: s }; s.setAttribute('role', 'radiogroup'); s.setAttribute('aria-label', o.label); s.setAttribute('data-rp-nosnap', '');
    o.items.forEach(function (x) { var b = mk('button'); b.type = 'button'; b.setAttribute('role', 'radio'); b.setAttribute('data-v', x.id); b.textContent = x.label; if (x.why || x.title) b.title = x.why || x.title; if (x.why) b.setAttribute('aria-disabled', 'true'); s.appendChild(b); });
    S.value = function () { return o.value; }; S.items = o.items; S.label = o.label;
    S.set = function (id) { o.value = id; [].forEach.call(s.children, function (b) { var on = b.getAttribute('data-v') === String(id); b.setAttribute('aria-checked', on ? 'true' : 'false'); b.tabIndex = on ? 0 : -1; }); };
    S.pick = function (id) { var x = o.items.filter(function (i) { return i.id === id; })[0]; if (!x || x.why || id === o.value) return; S.set(id); if (o.onPick) o.onPick(id); };
    s.addEventListener('click', function (e) { var b = e.target.closest('button'); if (b) S.pick(b.getAttribute('data-v')); });
    s.addEventListener('keydown', function (e) { var d = /^Arrow(Right|Down)$/.test(e.key) ? 1 : /^Arrow(Left|Up)$/.test(e.key) ? -1 : 0; if (!d) return; e.preventDefault(); e.stopPropagation(); var k = [].slice.call(s.children), i = k.indexOf(D.activeElement); for (var n = 1; n <= k.length; n++) { var q = k[(i + d * n + k.length * 2) % k.length]; if (q.getAttribute('aria-disabled') !== 'true') { S.pick(q.getAttribute('data-v')); q.focus(); break; } } });
    s.__seg = S; var h = s;
    if (o.short) { h = mk('span', 'wts-seg-h'); h.__seg = S; var m = mk('span', 'wts-m', '<button type="button" class="wts-b"></button><div class="wts-p wts-p--l"></div>'), set0 = S.set; h.appendChild(s); h.appendChild(m); S.el = h;
      MENU(m.firstChild, m.lastChild, { rows: function () { return o.items.map(function (x) { return { label: x.label, checked: x.id === o.value, why: x.why, view: true, run: function () { S.pick(x.id); } }; }); } });
      S.set = function (id) { set0(id); var x = o.items.filter(function (i) { return i.id === id; })[0]; m.firstChild.textContent = (x ? x.label : '') + ' ▾'; m.firstChild.setAttribute('aria-label', o.label + ', ' + (x ? x.label : '')); }; }
    host.appendChild(h); S.set(o.value); return S;
  }

  // ── bar. Tried in this order: (1) one line; (2) short forms: a switch with short:true becomes a list, a button with data-brief shows its short text;
  //    (3) rare tools (data-more="rare": Take from, Send to) go into More ▾; (4) the tab list gets its own line and everything is back;
  //    (5) short forms again, then tools marked data-more go into More ▾, last one first. In a window up to 520 px high never two lines. The main button and ESD never go. ──
  function moreRows(btn) {
    var bar = btn.classList.contains('wts-more') && btn.closest('.wts-bar,.wts-row2'), out = []; if (!bar) return out;
    [].forEach.call(bar.querySelectorAll('.is-in-more'), function (t) {
      if (t.__seg) { out.push({ head: t.__seg.label }); t.__seg.items.forEach(function (x) { out.push({ label: x.label, checked: x.id === t.__seg.value(), why: x.why, view: true, run: function () { t.__seg.pick(x.id); } }); }); return; }
      var q = t.__menu && t.__menu.rows ? t.__menu.rows() : null; if (q && q.length <= 8) { out.push({ head: t.querySelector('.wts-b').textContent.replace(/\s*▾\s*$/, '') }); out = out.concat(q); return; }      // a short menu stands in More with its heading: no menu inside a menu
      var b = t.matches('button') ? t : t.querySelector('.wts-b'), l = (b.getAttribute('aria-label') || b.textContent).replace(/\s*▾\s*$/, '').trim(); out.push({ label: l, checked: b.hasAttribute('aria-pressed') ? b.getAttribute('aria-pressed') === 'true' : null, hint: t.__menu ? '▸' : '', why: b.getAttribute('aria-disabled') === 'true' ? b.title : null, run: function () { if (t.__menu) t.__menu.open(true); else b.click(); } });
    });
    if (out.length) out.push({ sep: true }); return out;
  }
  //    The row over a view (.wts-row2) does the same with its tools: short forms, then data-more into its Options ▾ (a button.wts-more, when the row has one). Its small tabs have their own line, in a low window they share it.
  function BAR(bar) {
    if (!bar || !bar.clientWidth || !real(bar)) return; var sub = bar.classList.contains('wts-row2'), kh = MAIN().getAttribute('data-h'), low = sub ? kh !== 'ok' : kh === 'min', auto = bar.querySelector('.wts-more');
    if (!auto && !sub) { var w = mk('span', 'wts-m wts-more--auto', '<button type="button" class="wts-b wts-more">More ▾</button><div class="wts-p"></div>'), last = bar.querySelector('.wts-b--main:not([data-in]),.wts-b--stop,[data-end]'); while (last && last.parentNode !== bar) last = last.parentNode; bar.insertBefore(w, last || null); MENU(w.firstChild, w.lastChild, {}); }
    var first = bar.firstElementChild, T = first && first.classList.contains('wts-tabs') ? first : null, W = bar.clientWidth, sw = [].slice.call(bar.querySelectorAll('.wts-seg-h,[data-brief]')).reverse();
    function brief(e, on) { if (e.__seg) e.classList.toggle('is-short', on); else { if (!e.__long) e.__long = e.getAttribute('data-long') || e.textContent; var t = on ? e.getAttribute('data-brief') : e.getAttribute('data-long') || e.__long; if (e.textContent !== t) e.textContent = t; } }
    function wide(e) { return e.classList.contains('wts-tabs') ? [].reduce.call(e.children, function (a, c) { return a + (c.classList.contains('wts-tabs-n') ? 0 : c.offsetWidth); }, 2) : e.offsetWidth; }
    function kids(e) { return [].reduce.call(e.children, function (a, c) { return a.concat(cs(c).display === 'contents' ? kids(c) : c); }, []); }      // a box that only groups (display:contents) counts as its content
    function need(skip) { return kids(bar).reduce(function (a, e) { return e === skip || e.classList.contains('is-in-more') || cs(e).display === 'none' ? a : a + 6 + (e.classList.contains('wts-sp') || e.classList.contains('is-soft') ? 0 : wide(e)); }, -6); }
    function reset() { bar.classList.remove('is-two', 'has-more'); sw.forEach(function (e) { brief(e, false); }); [].forEach.call(bar.querySelectorAll('.is-in-more'), function (e) { e.classList.remove('is-in-more'); }); }
    function shorter(skip, floor) { sw.forEach(function (e) { if (need(skip) + floor > W) brief(e, true); }); }
    function away(sel, skip, floor) { var m = [].slice.call(bar.querySelectorAll(sel)).reverse(); while (m.length && need(skip) + floor > W) { bar.classList.add('has-more'); m.shift().classList.add('is-in-more'); } }
    reset(); if (!sub) { shorter(null, 0); if (need() > W) away('[data-more=rare]', null, 0); }
    if (sub || need() > W) { reset(); if (T && !low && !sub) bar.classList.add('is-two'); var floor = low && T ? 150 : 0; shorter(T, floor); if (auto || !sub) away('[data-more]', T, floor); }      // low window: the tab list keeps at least 150 px and slides
    if (T && T.__slide) { var on = T.querySelector('[aria-selected=true]'); if (on) intoSight(T, on); T.__slide(); }
  }

  function fit(e) { if (HELD) { WISH = true; return; } var r = e.closest('.wts-bar,.wts-row2'); if (r) BAR(r); else if (e.__slide) e.__slide(); }
  // The text of a button that changes (Analyse / Cancel, Solve / Solve for 700 STB/d, Upsets 1): always through this call. The bar keeps the long text of a button with a short form and would write an old one back.
  function TEXT(b, long, brief) {
    if (brief) { b.setAttribute('data-brief', brief); b.setAttribute('data-long', long); b.setAttribute('aria-label', long.replace(/\s*▾\s*$/, '')); b.title = long; } else if (b.hasAttribute('data-brief')) { ['data-brief', 'data-long', 'aria-label', 'title'].forEach(function (a) { b.removeAttribute(a); }); b.__long = null; }
    if (b.textContent !== long) b.textContent = long; fit(b);
  }

  // ── folds ────────────────────────────────────────────────────────────
  function valueText(id) { var e = $(id); if (!e) return ''; if (e.tagName === 'SELECT') return (e.options[e.selectedIndex] || {}).text || ''; if (e.type === 'checkbox') return e.checked ? 'on' : 'off'; var u = e.parentNode.querySelector('.wts-u,.wts-u0'), l = e.closest('.fg-item'); l = l && l.querySelector('label'); var m = l && /\(([^()]*(?:\([^()]*\))?[^()]*)\)\s*$/.exec(l.textContent); var x = shown(e); return x === '' ? '' : num(x) + ' ' + (u ? u.textContent : m ? m[1] : ''); }
  var FOLDS = [];
  function FOLD(sec, o) {
    o = o || {}; var b = sec.querySelector('.wts-fold-b'), p = sec.querySelector('.wts-fold-p'), v = b.querySelector('.wts-fold-v'), key = o.key && 'wtspref_fold_' + o.key, F = {};
    function sum() { if (v) v.textContent = o.sum ? o.sum() : (o.ids || []).map(valueText).filter(Boolean).join(' · '); }
    F.open = function (on, quiet) { mark(p, 'fold', !on); b.setAttribute('aria-expanded', on ? 'true' : 'false'); if (key && !quiet) ls(key, on ? '1' : '0'); if (!quiet && o.onOpen) o.onOpen(on); };
    F.isOpen = function () { return b.getAttribute('aria-expanded') === 'true'; }; F.sum = sum; p.__fold = F;
    b.addEventListener('click', function () { F.open(!F.isOpen()); }); p.addEventListener('change', sum); FOLDS.push({ el: sec, sum: sum });
    sum(); F.open(key ? ls(key) === '1' : !!o.open, true); return F;
  }

  // ── strip ────────────────────────────────────────────────────────────
  // simple: a finished entry (Enter, Tab, leaving, ↑ ↓, a list) gives the page exactly one 'change'.
  // together: a finished entry only waits; Enter in any cell or the button sends all waiting cells in one go to onSet([{key, el, from, to, auto}]); no 'change' reaches the page.
  var STRIPS = [];
  // The first press into a number field marks what stands in it, so the next digits take its place ("4350" typed over never becomes "43504400"); a second one
  // sets the caret, a drag marks what it marks. A press on the name of the field counts too, and so does the press after a finished or refused entry or one with a
  // unit, where the focus stayed in the field or a program gave it back: the number that stands there is the one that is set, and the next digits replace it. Whether the user has dragged is read from the way of the pointer: the browser counts the marked number of a field that was left as the selection of
  // the page. A number still marked from before would get its caret only after the click: the old mark goes with the press, and the new one is set once more after it.
  function MARKPRESS(root) {
    if (!root || root.__wtsMark || !root.addEventListener) return; root.__wtsMark = true;
    var p = null, num = function (t) { return t && t.nodeType === 1 && t.matches('input[type=number]') && !t.disabled && !t.readOnly; };
    root.addEventListener('pointerdown', function (e) {
      var t = e.target, lb = t.closest && t.closest('label'); if (lb && num(lb.control)) t = lb.control;
      p = num(t) && (D.activeElement !== t || t.__again) ? { el: t, x: e.clientX || 0, y: e.clientY || 0 } : null;
      // h1: not for a finger. The browser brings the field the cursor stands in into view when its mark goes, so the page ran away under the tap and another field got it
      if (p && !/touch|pen/.test(e.pointerType || '') && G.getSelection) { var s = G.getSelection(); if (s && s.removeAllRanges) s.removeAllRanges(); }
    });
    root.addEventListener('focusin', function (e) { e.target.__again = true; }, true);
    root.addEventListener('change', function (e) { e.target.__again = true; }, true);
    root.addEventListener('input', function (e) { if (!mine) e.target.__again = false; }, true);      // typing; not what the kit gives back
    root.addEventListener('click', function (e) {
      var t = e.target, q = p; p = null; if (t !== (q && q.el) && t.closest && t.closest('label')) { p = q; return; }      // a press on the name: the browser presses its field next
      if (q && t !== q.el && t.contains && t.contains(q.el)) t = q.el;      // the page moved under the press: the field has the focus all the same
      if (!q || q.el !== t || D.activeElement !== t) return; t.__again = false; if (Math.abs((e.clientX || 0) - q.x) > 4 || Math.abs((e.clientY || 0) - q.y) > 4) return;
      t.select(); var v = shown(t); setTimeout(function () { if (D.activeElement === t && shown(t) === v) t.select(); }, 0);
    });
  }
  // the width in which a cell shows its name and its whole number: [needs, is cut now]
  var PEN = null;
  function cellNeeds(c) {
    var f = [].filter.call(c.matches('.fg-item') ? [c] : c.querySelectorAll('.fg-item'), function (x) { return x.offsetWidth && !x.classList.contains('wts-pane-off'); })[0], i = f && inp(f), l, w, t; if (!i || !i.offsetWidth) return [0, false];
    l = f.querySelector('label'); PEN = PEN || D.createElement('canvas').getContext('2d'); w = cs(i); PEN.font = w.fontWeight + ' ' + w.fontSize + ' ' + w.fontFamily; t = i.tagName === 'SELECT' ? (i.options[i.selectedIndex] || {}).text || '' : shown(i);
    t = PEN.measureText(t).width + (parseFloat(w.paddingLeft) || 0) + (parseFloat(w.paddingRight) || 0) + 2; w = l ? l.scrollWidth - l.clientWidth : 0;
    l = f.scrollWidth - f.clientWidth; l = l > 0 ? l + (parseFloat(cs(f).paddingRight) || 0) : 0;      // what stands out of the cell now
    return [Math.ceil(f.offsetWidth + l + w + Math.max(t, 54) - i.offsetWidth) + 2, w > 1 || t > i.offsetWidth + 1];      // 54 = the smallest field in that line (style sheet)
  }
  function STRIP(el, o) {
    o = o || {}; var S = { el: el, together: !!o.together, all: false, was: [] }, keys = o.keys || [], open = null, wait = [], busy = false;           // open = the entry under the cursor, wait = [{el, v, memo}] with the value that is set
    function cellOf(t) { return t.closest('.fg-item'); }
    function k(t) { return t.id || t.getAttribute('data-k'); }
    function top(c) { return c.parentNode.classList.contains('wts-cell') ? c.parentNode : c; }
    function grab(t) { return { el: t, v: shown(t), memo: memo(t) }; }
    function waiting(t) { return wait.filter(function (w) { return w.el === t; })[0] || null; }
    function base(t) { return waiting(t) || (open && open.el === t ? open : null); }
    var btn = mk('button', 'wts-strip-all'); btn.type = 'button'; btn.setAttribute('data-rp-nosnap', ''); el.appendChild(btn);
    if (G.WTS_units && G.WTS_units.unitButtons) G.WTS_units.unitButtons(el);      // the unit of every cell: blue = can be pressed, grey = there is only one
    [].forEach.call(el.querySelectorAll('.fg-item'), function (c) { var i = inp(c); if (i && keys.indexOf(k(i)) >= 0) top(c).classList.add('is-key'); if (i && i.tagName === 'SELECT' && !c.querySelector('.wts-u,.wts-u0')) c.classList.add('is-list'); });
    S.layout = function () {
      if (HELD) { WISH = true; return; } var m = MAIN(), short = keys.length && (m.getAttribute('data-w') === 's' || m.getAttribute('data-h') === 'min'); el.classList.toggle('is-short', !!short); el.classList.toggle('is-all', S.all); var n = 0;
      [].forEach.call(el.children, function (c) { if (c === btn || c.classList.contains('card-title') || c.classList.contains('is-open')) return; if (!c.hidden) n++; mark(c, 'strip', short && !S.all && !c.classList.contains('is-key')); });
      var per = Math.max(3, Math.floor((el.clientWidth || 1000) / (mq('(pointer:coarse)') ? 112 : 99))), rows = Math.ceil(n / per); el.style.setProperty('--wts-cols', Math.ceil(n / rows));
      btn.textContent = S.all ? 'Fewer values ▴' : 'All ' + n + ' values ▾'; btn.setAttribute('aria-expanded', S.all ? 'true' : 'false'); btn.removeAttribute('aria-label');
      // a phone held sideways has one line. Where a name or a number would be cut, the button gives its words away, then each cell gets the width it needs, and
      // the last cells go (they stand among all values) until the rest fits
      [].forEach.call(el.children, function (c) { css(c, 'flex', null); });
      if (short && !S.all && m.getAttribute('data-h') === 'min') {
        var row = [].filter.call(el.children, function (c) { return c.classList.contains('is-key') && !c.hidden && c.offsetWidth; }), cut = function () { return row.some(function (c) { return cellNeeds(c)[1]; }); }, sum = function () { return need.reduce(function (a, x) { return a + x; }, btn.offsetWidth + 2); }, need;
        if (cut()) { btn.textContent = 'All ' + n + ' ▾'; btn.setAttribute('aria-label', 'All ' + n + ' values'); }
        if (cut()) { need = row.map(function (c) { return cellNeeds(c)[0]; }); while (row.length > 1 && sum() > el.clientWidth) { mark(row.pop(), 'strip', true); need.pop(); } row.forEach(function (c, i) { css(c, 'flex', '1 1 ' + need[i] + 'px'); }); }
      }
      lists(); el.classList.remove('is-tight'); if ([].some.call(el.querySelectorAll('.fg-item'), function (c) { var l = c.querySelector('label'); return c.offsetWidth && l && l.scrollWidth > l.clientWidth + 1; })) el.classList.add('is-tight');       // no room for the ▾ behind the unit
    };
    btn.addEventListener('click', function () { S.all = !S.all; LAYOUT(); });
    // a list whose chosen text is too long for its cell shows the short form of that text (data-short of the option: "#12 DD"); the open list and the reports have the whole one
    function lists() { [].forEach.call(el.querySelectorAll('.fg-item.is-list>select'), function (s) { var o = s.options[s.selectedIndex], n = o && o.getAttribute('data-short'); [].forEach.call(s.options, function (x) { if (x.hasAttribute('label') && x.hasAttribute('data-short')) x.removeAttribute('label'); }); if (n && cellNeeds(cellOf(s))[1]) o.setAttribute('label', n); }); }
    // a cell with several fields: S.pick(cell, id) says which one stands in the closed cell; S.cell(cell, on) opens or closes the box. All fields stay the page's own inputs.
    el.__openCell = function (w, on) { S.cell(w, on); };
    S.pick = function (w, id) { w.__pick = id; [].forEach.call(w.querySelectorAll('.fg-item'), function (c) { mark(c, 'cell', !w.__ph && k(inp(c)) !== id); }); };
    S.cell = function (w, on) {
      if (!!on === !!w.__ph) return; if (on) { [].forEach.call(el.querySelectorAll('.wts-cell.is-open'), function (x) { S.cell(x, false); }); closeMenus(); w.__ph = mk('div', 'wts-cell-ph'); el.insertBefore(w.__ph, w); w.style.setProperty('--wts-x', Math.max(0, Math.min(w.__ph.offsetLeft, el.clientWidth - 340)) + 'px'); } else { w.__ph.remove(); w.__ph = null; }
      w.classList.toggle('is-open', !!on); el.classList.toggle('is-open', !!on); S.pick(w, w.__pick); if (on) { var i = inp(w); i.focus({ preventScroll: true }); if (i.select) i.select(); }
    };
    el.addEventListener('click', function (e) { var u = e.target.closest('.wts-cell .wts-u'); if (u) { e.stopPropagation(); S.cell(u.closest('.wts-cell'), true); } });
    S.outside = function (t) { [].forEach.call(el.querySelectorAll('.wts-cell.is-open'), function (w) { if (!w.contains(t)) S.cell(w, false); }); };
    var box = null; if (o.together) { box = mk('div', 'wts-setbox rp-skip', '<div hidden role="status"><span></span><button type="button" class="wts-b wts-b--main">Set</button></div>'); el.after(box); box.querySelector('button').addEventListener('click', function () { send(); }); }
    function look(t, st, say) {                        // st: '' | 'pending' | 'set'
      var c = cellOf(t); if (!c) return; c.classList.toggle('is-pending', st === 'pending'); c.classList.toggle('is-set', st === 'set'); if (st === 'set') t.__again = true; c.classList.remove('is-narrow'); if (st === 'set') { var l = c.querySelector('label'); if (l && l.scrollWidth > l.clientWidth + 1) c.classList.add('is-narrow'); } if (say) c.setAttribute('data-say', say); else c.removeAttribute('data-say');
    }
    function count() { if (!box) return; var n = wait.filter(function (w) { return !w.auto; }).length || wait.length, d = box.firstChild; d.hidden = !n; if (n) { d.firstChild.textContent = 'Enter sets ' + (n === 1 ? 'it' : 'them'); d.lastChild.textContent = n === 1 ? 'Set 1 value' : 'Set ' + n + ' values'; } }
    function paint(t) {                                // after each key
      var b = base(t), diff = b && shown(t) !== b.v; if (o.together) { if (diff && !waiting(t)) wait.push(b); if (diff) waiting(t).auto = false; else if (waiting(t)) wait.splice(wait.indexOf(waiting(t)), 1); count(); }
      look(t, diff ? 'pending' : '', diff && !o.together ? room4(t) : null);
    }
    function room4(t) { var c = cellOf(t), l = c.querySelector('label'); return c.clientWidth - l.scrollWidth > 88 ? 'Enter sets it' : 'Enter ↵'; }
    function find(key) { return [].filter.call(el.querySelectorAll('input,select'), function (i) { return k(i) === key; })[0] || null; }
    function unit(c) { var U = G.WTS_units, t = c.getAttribute('data-wts-unit-cat'); return t && U && U.getSystem() === 'metric' ? function (x, back) { return U.convertCategory(x, t, back ? 'imperial' : 'metric', back ? 'metric' : 'imperial'); } : function (x) { return x; }; }
    S.num = function (key) { var c = find(key), x = c ? parseFloat(shown(c)) : NaN; return isFinite(x) ? unit(c)(x) : NaN; };                             // the number in Field units, as derive needs it
    S.set = function (key, x, say) { var c = find(key); if (!c || !isFinite(x)) return; var y = unit(c)(x, true), dp = +c.getAttribute('data-dp'), text = String(+(c.hasAttribute('data-dp') ? y.toFixed(dp) : y.toPrecision(4))); if (shown(c) === text) return; if (!waiting(c)) { var g0 = grab(c); g0.auto = true; wait.push(g0); } put(c, text); var w = waiting(c); if (w.v === text) { wait.splice(wait.indexOf(w), 1); look(c, ''); } else { w.say = say; look(c, 'pending', say); } count(); };      // the page moves another cell (GOR, water cut): it waits too
    S.value = function (key) { var c = find(key); return c ? shown(c) : null; };
    S.clear = function (t) { look(t, ''); };
    // for the page itself: asSet(fn) = the page calculates while cells wait, for this call the fields hold the values that are set; drop(key) = the page writes this cell now, a typed text goes;
    // commit(key) = this one waiting cell counts from now on (true), the page calculates by itself, the others go on waiting
    S.asSet = function (fn) { var l = wait.map(function (w) { return { el: w.el, set: { v: w.v, memo: w.memo }, now: grab(w.el) }; }); l.forEach(function (x) { quiet(x.el, x.set); }); try { return fn(); } finally { l.forEach(function (x) { quiet(x.el, x.now); }); } };
    S.drop = function (key) { var c = find(key), w = c && waiting(c); if (w) { wait.splice(wait.indexOf(w), 1); look(c, ''); count(); } if (open && open.el === c) open = null; return w ? { v: w.v, memo: w.memo } : null; };
    S.commit = function (key) { var c = find(key), w = S.drop(key); if (!w) return false; look(c, 'set'); fire(c, 'input'); return true; };
    S.waiting = function () { return wait.map(function (w) { return k(w.el); }); };
    S.committed = function (t) { var b = base(t); return b && shown(t) !== b.v ? { v: b.v, memo: b.memo, waits: !!waiting(t) } : null; };
    function finish(t) { t.blur(); if (open && open.el === t && shown(t) !== open.v) fire(t, 'change'); }                                              // leaving a field sends its 'change'; where it does not (a value the entry box wrote, the test harness) the strip sends it
    S.settle = function () { if (!o.together && open && here(open.el) && shown(open.el) !== open.v) finish(open.el); };      // an open entry of a simple strip counts; waiting cells of a running model never set themselves
    S.back = function () { var typed = wait.filter(function (w) { return !w.auto; }), n = (typed.length ? typed : wait).map(function (w) { return (cellOf(w.el).querySelector('label').getAttribute('data-short') || '') + ' ' + num(shown(w.el)); }); var l = wait; wait = []; l.forEach(function (w) { giveBack(w.el, w); look(w.el, ''); }); open = null; count(); return n; };
    function send() {
      if (!wait.length) return; S.was = wait.map(function (w) { return { el: w.el, v: w.v, memo: w.memo }; }); var l = wait.map(function (w) { return { key: k(w.el), el: w.el, from: w.v, to: shown(w.el), auto: !!w.auto }; }), els = wait.map(function (w) { return w.el; }), says = wait.map(function (w) { return w.auto && w.say || null; }); wait = []; open = null; count();
      var f = typeof o.after === 'function' ? o.after() : null; busy = true; if (f && f.focus) f.focus({ preventScroll: true }); busy = false;      // the focus goes first: leaving a typed field fires its own 'change', which must not count again
      els.forEach(function (t, n) { look(t, 'set', says[n]); fire(t, 'input'); });                                                              // the autosave hears these; the page does not
      [].forEach.call(el.querySelectorAll('.wts-cell.is-open'), function (w) { S.cell(w, false); }); if (o.onSet) o.onSet(l);
    }
    S.send = send; S.units = function () { if (open && !waiting(open.el)) open = D.activeElement === open.el ? grab(open.el) : null; };      // the unit system changed: the value remembered for the field under the cursor was in the old unit
    el.addEventListener('focusin', function (e) { if (e.target.matches('input,select') && !waiting(e.target)) open = grab(e.target); });
    el.addEventListener('focusout', function (e) { if (o.together && !mine && open && open.el === e.target && shown(e.target) === open.v && !(e.relatedTarget && e.relatedTarget.closest && e.relatedTarget.closest('.wts-ue'))) open = null; });      // left as it was (not for its entry box): what the page or an example of the help writes there later is not the entry of the user
    // Enter in the entry box (a value typed with its unit): the box has shown the converted value before the press, so that one Enter sets all that waits. A refused value stays in question.
    el.addEventListener('wts:entry-enter', function (e) { if (o.together && e.target.matches('input') && !S.bad && wait.length) send(); });
    el.addEventListener('wts:entry-undone', function (e) { if (e.target.matches('input') && !waiting(e.target)) open = grab(e.target); });      // the entry box opens (a press on the unit, without the focus in the field): this is the value that is set
    // An unfinished entry goes no further than this: autosave and units layer have heard it (they listen further up), the page has not. The autosave asks WTS_ui.committed(el) and keeps the value that is set.
    function quietly(t) { return !!o.together && !mine && !busy && t.matches('input,select') && !base(t); }                  // nobody typed here: a button of the page, an example, a jump from another page or the autosave wrote it. It counts at once, and the event goes on its way
    el.addEventListener('input', function (e) { if (quietly(e.target)) return; if (e.target.matches('input,select')) { if (!mine) { [].forEach.call(el.querySelectorAll('.is-set'), function (c) { c.classList.remove('is-set'); c.removeAttribute('data-say'); }); paint(e.target); } } e.stopPropagation(); }, true);
    // another value may need more room than its cell has: a list looks again, and on a phone held sideways the line is shared out again
    var again = 0; S.again = function () { if (!el.offsetWidth || again || !G.requestAnimationFrame) return; again = G.requestAnimationFrame(function () { again = 0; if (!here(el)) return; if (MAIN() && MAIN().getAttribute('data-h') === 'min') S.layout(); else lists(); }); };
    el.addEventListener('change', function (e) {
      var t = e.target; if (!t.matches('input,select')) return; S.again();
      if (quietly(t)) { if (o.onSet) o.onSet([{ key: k(t), el: t, from: null, to: shown(t), auto: false }]); return; }
      if (o.together) { e.stopPropagation(); if (busy || mine) return; S.bad = false; paint(t); if (o.derive) o.derive(k(t), S); return; }
      open = grab(t); look(t, 'set');
    }, true);
    function step(t, up) {                              // data-inc is in Field units; in Metric the nearest step of 1, 2 or 5
      var U = G.WTS_units, c = t.getAttribute('data-wts-unit-cat'), st = parseFloat(t.getAttribute('data-inc')) || 1, lo = parseFloat(t.min), cv = function (x) { return U.convertCategory(x, c, 'imperial', 'metric'); };
      if (c && U && U.getSystem() === 'metric') { var d = Math.abs(cv(st) - cv(0)), p = Math.pow(10, Math.floor(Math.log(d) / Math.LN10 + 1e-9)); if (d > 0) st = [1, 2, 5, 10].map(function (m) { return m * p; }).sort(function (x, y) { return Math.abs(Math.log(x / d)) - Math.abs(Math.log(y / d)); })[0]; if (isFinite(lo)) lo = cv(lo); }
      var v = (parseFloat(shown(t)) || 0) + (up ? st : -st); if (isFinite(lo) && v < lo) v = lo;
      put(t, String(+v.toFixed(6))); if (o.together) { paint(t); if (o.derive) o.derive(k(t), S); } else { fire(t, 'input'); fire(t, 'change'); }
    }
    el.addEventListener('keydown', function (e) {
      var t = e.target; if (o.together && e.key === 'Enter' && wait.length && t.tagName === 'BUTTON' && !t.classList.contains('wts-strip-all')) { e.preventDefault(); send(); return; }      // while values wait, Enter sets them wherever the focus is in the strip; the space bar presses the button
      if (!t.matches('input,select')) return;
      if (e.key === 'Escape') { var b = base(t), w0 = t.closest('.wts-cell.is-open'); if (w0 && !(b && shown(t) !== b.v)) { e.preventDefault(); e.stopPropagation(); S.cell(w0, false); var u0 = [].slice.call(w0.querySelectorAll('.fg-item:not(.wts-pane-off) .wts-u')).pop(); if (u0) u0.focus(); /* the button of the field in sight */ return; } if (b && shown(t) !== b.v) { e.preventDefault(); e.stopPropagation(); if (waiting(t)) wait.splice(wait.indexOf(waiting(t)), 1); giveBack(t, b); open = grab(t); look(t, ''); count(); if (t.select) t.select(); } }
      else if (e.key === 'Enter') { e.preventDefault(); if (o.together) { if (wait.length) { S.bad = false; if (o.derive && base(t) && shown(t) !== base(t).v) o.derive(k(t), S); if (S.bad) return; send(); } else { var f = typeof o.after === 'function' ? o.after() : null; if (f && f.focus) f.focus({ preventScroll: true }); } return; }
        var id = t.id; finish(t); if (mq('(pointer:coarse)')) return; var n = t.isConnected ? t : $(id); if (n) { n.focus({ preventScroll: true }); if (n.select) n.select(); } }      // leaving the field gives exactly one 'change'; on touch the keyboard closes
      else if ((e.key === 'ArrowUp' || e.key === 'ArrowDown') && t.tagName === 'INPUT' && t.getAttribute('data-inc')) { e.preventDefault(); step(t, e.key === 'ArrowUp'); }
    });
    MARKPRESS(el);
    TIDY(); STRIPS.push(S); if (HELD) WISH = true; else S.layout(); return S;
  }
  if (HAS) D.addEventListener('wts:unit-system-changed', function () { STRIPS.forEach(function (s) { if (here(s.el)) s.units(); }); if (LASTF) LASTF = { el: LASTF.el, prev: null, now: grab(LASTF.el) }; });      // the value remembered for the field with the focus was in the old unit
  // the value that is set while another one is being typed, for the autosave; null = what stands in the field is set. A page whose rows wait for Enter too says so with data-entry on their root.
  function committed(el) {
    for (var i = 0; i < STRIPS.length; i++) if (STRIPS[i].el.contains(el)) return STRIPS[i].committed(el) || null;
    return LASTF && LASTF.typed && LASTF.el === el && el.closest && el.closest('[data-entry]') && shown(el) !== LASTF.now.v ? { v: LASTF.now.v, memo: LASTF.now.memo } : null;      // typed: what the page itself wrote into the field after an entry is no open entry, it is set
  }
  function asSet(fn) { return STRIPS.filter(function (s) { return s.together && here(s.el) && s.waiting().length; }).reduce(function (f, s) { return function () { return s.asSet(f); }; }, fn)(); }      // a calculation that did not come from the strip
  // leave: true = the page or the well is left (said to the help panel first: an example it put into the fields goes out; a page adds to detail.left what was typed there
  // and never counted, as the line of the schematic does), 'units' = the unit system changes
  // An entry that is refused because the page is left would be lost without a word (the note stands at a field that goes): it is said on the new page too. The press on the
  // tab of another page takes the focus out of the field first, so a refusal of the same press counts as well (PRESS = number of the last press or key).
  var LEFT = null, PRESS = 0, SAIDNO = null;
  if (HAS) ['pointerdown', 'keydown'].forEach(function (t) { D.addEventListener(t, function () { PRESS++; }, true); });
  function settle(leave) { var left = [], ev, a; LEFT = leave === true ? [] : null; if (LEFT && SAIDNO && SAIDNO.press === PRESS && here(SAIDNO.el)) LEFT.push(SAIDNO.say); if (leave === true && D && D.dispatchEvent && G.CustomEvent) { ev = new G.CustomEvent('wts:page-leave', { detail: { left: [] } }); D.dispatchEvent(ev); left = left.concat((ev.detail && ev.detail.left) || []); } STRIPS.forEach(function (s) { if (!here(s.el)) return; s.settle(); if (leave && s.together && s.waiting().length) left = left.concat(s.back()); }); a = D && D.activeElement; if (a && a.matches && a.matches('#pgBody [data-entry] input') && !a.closest('.wts-strip') && LASTF && LASTF.typed && LASTF.el === a && shown(a) !== LASTF.now.v) { a.blur(); if (LASTF && LASTF.typed && LASTF.el === a && shown(a) !== LASTF.now.v) fire(a, 'change'); }      // an open entry of a row counts too, like that of a simple strip
    left = left.concat(LEFT || []); LEFT = null; return left.length ? 'Not set: ' + left.join(', ') : null; }      // the caller shows the sentence with done() when the new page or unit stands (a page change clears an older message)

  // ── answers ──────────────────────────────────────────────────────────
  function ANSWERS(host, list, onPick) {                // list: [{label, value, st:'ok'|'warn'|'bad'|null, open, title, old}]
    while (host.children.length > list.length) host.lastChild.remove();
    list.forEach(function (a, i) { var b = host.children[i]; if (!b) { b = mk('button', 'wts-a', '<span></span><b></b>'); b.type = 'button'; b.addEventListener('click', function () { if (onPick && (b.__open || onPick.length > 1)) onPick(b.__open, b); }); host.appendChild(b); }
      b.__open = a.open; b.__at = a.at || null; b.className = 'wts-a' + (a.st ? ' is-' + a.st : '') + (a.old ? ' is-old' : ''); if (b.firstChild.textContent !== a.label) b.firstChild.textContent = a.label; if (b.lastChild.textContent !== a.value) b.lastChild.textContent = a.value; b.title = a.title || ''; b.setAttribute('aria-label', a.label + ' ' + a.value + (a.st === 'warn' ? ', needs a look' : a.st === 'bad' ? ', not right' : '') + (a.old ? ', old: inputs changed' : '')); });
    var was = host.__h; host.__h = host.offsetHeight; if (host.__h !== was) { LAYOUT(); if (was !== undefined) REFIT(); }      // the row came, went or got another line: free height again, and what stands on the page already is drawn again
  }
  // ── old results: chip in the header, faded result with a chip in its title, run button orange ──
  var OLD = null;                                      // {route, why}: what a module said about the open page; the one writer of the chip (chip() in the host page) asks staleWhy()
  function STALE(on, o) {                               // {why, boxes:[result boxes], answers: element, run: button}
    o = o || {}; OLD = on ? { route: route(), why: String(o.why || '') } : null;
    each(o.boxes, function (b) { if (!b) return; b.classList.toggle('wts-old', !!on); var t = b.querySelector('.rbox-title,.card-title'), x = b.querySelector('.wts-oldchip'); if (on && t && !x) { x = mk('span', 'wts-oldchip rp-skip', 'Inputs changed'); t.appendChild(x); } else if (!on && x) x.remove(); });
    if (o.answers) each(o.answers.children, function (a) { a.classList.toggle('is-old', !!on); }); if (o.run) o.run.classList.toggle('wts-b--main', !!on);
    if (G.WTS_shell && typeof G.WTS_shell.chip === 'function') G.WTS_shell.chip();
  }
  function staleWhy() { return OLD && OLD.route === route() ? OLD.why : null; }

  // ── messages ─────────────────────────────────────────────────────────
  function SAY(text) { if (!HAS || !D.body) return; var e = $('wts_say'); if (!e) { e = mk('div', 'wts-vh'); e.id = 'wts_say'; e.setAttribute('role', 'status'); D.body.appendChild(e); } e.textContent = ''; e.textContent = text; }
  // Done, can be undone. One message at a time. A status line that writes its own messages takes it over (line.__say); in another one it stands while it fits there
  // whole: a reading that has no room beside it goes out of sight as a whole (CSS), never in the middle of a number. Without such a line, or without room in it, it is a
  // box over the lower left of the working area, above all that lies at the lower edge there. It never moves the page.
  function lineNow() { var l = D.querySelector('#pgBody .wts-status:not(.wts-pane-off)'); return l && l.getClientRects && l.getClientRects().length && !l.closest('.wts-pane-off') ? l : null; }
  function DONE(text, o) {
    o = o || {}; if (!HAS) return; var old = D.querySelector('.wts-msg'), line = lineNow(); if (old && old.remove) old.remove(); if (line && line.__say && line.__say(text || null, o) !== false) return; if (!text) return; SAY(text);
    var m = mk('div', 'wts-msg rp-skip', '<span></span>'); m.firstChild.textContent = text; m.firstChild.title = text; m.setAttribute('data-rp-nosnap', '');
    function b(t, f, l) { var x = mk('button', '', t); x.type = 'button'; if (l) x.setAttribute('aria-label', l); x.addEventListener('click', function () { m.remove(); if (f) f(); }); m.appendChild(x); }
    if (o.undo) { b('Undo', o.undo); m.__undo = true; } b('×', null, 'Close'); SEAT(m); if (!o.undo) LEAVE(m); else m.addEventListener('animationend', function (e) { if (e.animationName === 'wts-msg-wait') m.__late = true; });
  }
  // A message with nothing to press but × goes by itself (6.5): it stood over the corner of a plot until it was closed. The style holds the time (7 s, it stands still under the
  // pointer and while the focus is on it), so no timer waits here. A message with Undo stays for a minute at least; after that it goes with the next press elsewhere on the page.
  if (HAS) D.addEventListener('pointerdown', function (e) { var m = D.querySelector('.wts-msg'); if (m && m.__late && !m.contains(e.target)) m.remove(); }, true);
  function LEAVE(m) { m.classList.add('is-short'); m.addEventListener('animationend', function (e) { if (e.animationName === 'wts-msg-out') m.remove(); }); }
  function SEAT(m) {                                   // also after a change of the window or of the tab: the message leaves a line that is closed or has no room for it any more
    if (m.__top) return; var l = m.classList.contains('wts-layer') ? null : lineNow();
    if (l) { if (m.parentNode !== l) l.appendChild(m); var s = m.firstChild, a = l.getBoundingClientRect(), r = m.getBoundingClientRect(); if (!(s.scrollWidth > s.clientWidth + 1 || l.scrollWidth > l.clientWidth + 1 || r.top > a.bottom - 6)) return; }
    if (!m.classList.contains('wts-layer')) { m.classList.add('wts-layer'); (MAIN() || D.body).appendChild(m); } FLOAT(m); if (m.__undo) ASIDE(m);
  }
  // w15: a message with Undo stays for a minute, so it lies over no field: where it would, and on touch always, it is a line of its own between the header and the page
  function ASIDE(m) {
    var b = $('pgBody'), q, M = MAIN(); if (m.__top || !b || !b.parentNode || !m.classList.contains('wts-layer') || !real(M)) return; q = m.getBoundingClientRect();
    if (!mq('(pointer:coarse)') && !(q.width && [].some.call(b.querySelectorAll('input,select,textarea'), function (e) { var r = e.getBoundingClientRect(); return r.width && r.right > q.left && r.left < q.right && r.bottom > q.top - 2 && r.top < q.bottom + 2 && !e.closest('.wts-pane-off'); }))) return;
    m.__top = true; m.classList.remove('wts-layer'); m.classList.add('wts-msg--top'); css(m, 'bottom', null); b.parentNode.insertBefore(m, b); m.remove = function () { if (m.parentNode) m.parentNode.removeChild(m); REFIT(); }; REFIT();
  }
  if (HAS) D.addEventListener('focusin', function (e) {      // a field that gets the focus under a message moves out from under it
    var m = D.querySelector('.wts-msg.wts-layer'), b = $('pgBody'), t = e.target; if (!m || !b || !b.contains(t)) return;
    var r = t.getBoundingClientRect(), q = m.getBoundingClientRect(), x = t.parentElement; if (!(r.bottom > q.top && r.top < q.bottom && r.left < q.right && r.right > q.left)) return;
    while (x && x !== b && !(x.scrollHeight > x.clientHeight + 1 && /auto|scroll/.test(cs(x).overflowY))) x = x.parentElement; if (x) x.scrollTop += r.bottom - q.top + 8;
  });
  function FLOAT(m) {                                  // what lies at the lower edge: the help sheet, the results of a narrow page (data-wts-low), the status line
    var b = $('pgBody'), M = MAIN(); if (!M || !b) return; var y = M.getBoundingClientRect().bottom, edge = y - (parseFloat(cs(b).paddingBottom) || 0) - 20, low = y;
    [].filter.call(D.querySelectorAll('.help-dock.is-sheet,[data-wts-low],#pgBody .wts-status'), function (e) { return e.getClientRects().length && !e.closest('.wts-pane-off'); }).map(function (e) { return e.getBoundingClientRect(); })
      .sort(function (p, q) { return q.bottom - p.bottom; }).forEach(function (r) { if (r.height && r.bottom > edge && r.top < low) low = r.top; });
    css(m, 'bottom', null); if (low >= y) return; css(m, 'bottom', '0px'); css(m, 'bottom', Math.round(m.getBoundingClientRect().bottom - low + 8) + 'px');
  }
  // A button that takes work away asks first: the first press writes the question into the button (true = asked just now, nothing is done yet), the second one does it.
  // A press anywhere else, or the focus on another control, takes the question back.
  var ASKED = null;
  function UNASK() { var a = ASKED; ASKED = null; if (a) { a.b.textContent = a.was; a.b.classList.remove('is-ask'); } }
  function ASK(b, text) { var again = ASKED && ASKED.b === b; UNASK(); if (again) return false; ASKED = { b: b, was: b.textContent }; b.textContent = text; b.classList.add('is-ask'); SAY(text); return true; }
  // Web page: the cloud part writes its messages ("Saved to the cloud (version 3).") into a box of its own at the upper right, where the tools of the header stand
  // now, and never takes it away. So they are told where every message stands: a finished action by DONE, a failure in the reminder line; the box itself is not shown.
  function cloudSays() {
    if (!G.MutationObserver || !D.body) return; var box = null;
    function tell() { var t = String(box.textContent || '').trim(); if (!t) return; if (box.getAttribute('data-kind') === 'err') NOTE({ id: 'cloud', text: t, bad: true, first: true }); else { if (NOTE.has('cloud')) NOTE('cloud'); DONE(t); } }
    var look = new G.MutationObserver(function (l) { l.forEach(function (m) { [].forEach.call(m.addedNodes || [], function (e) {
      if (box || e.nodeType !== 1 || !e.classList.contains('acct-toast')) return; box = e; look.disconnect(); e.style.display = 'none'; tell(); new G.MutationObserver(tell).observe(e, { childList: true, characterData: true, subtree: true });
    }); }); });
    look.observe(D.body, { childList: true });
  }
  // render() calls it before the new page draws: message and notes of the old page go, so what the new page writes while it draws stays. Not at 'h2oil:pagechange': that comes after the drawing.
  function CLEAR() { DONE(null); OLD = null; LASTF = null; HEADER.quiet(); if (NOTES.some(function (n) { return !n.keep; })) { NOTES = NOTES.filter(function (n) { return n.keep; }); NOTE({ id: '', gone: true }); } }
  var NOTES = [];
  function NOTE(n, gone) {                              // needs a decision or blocks the result: one line under the header (34 px), one at a time
    if (typeof n === 'string') n = { id: n, gone: true }; NOTES = NOTES.filter(function (x) { return x.id !== n.id; }); if (!n.gone && gone !== null) { if (n.first) NOTES.unshift(n); else NOTES.push(n); }
    if (DOWN && Date.now() - DOWN < 3000) LATE = true; else NOTELINE();
  }
  // The line moves the page by its height. Leaving a field with a press on another control writes it in the middle of that press, and the press would end beside
  // what was aimed at: the line comes (or goes) when the finger or the button of the mouse is up again.
  var DOWN = 0, LATE = false;
  if (HAS) { D.addEventListener('pointerdown', function () { DOWN = Date.now(); }, true); ['pointerup', 'pointercancel'].forEach(function (k) { D.addEventListener(k, function () { DOWN = 0; if (LATE) { LATE = false; setTimeout(NOTELINE, 40); } }, true); }); }      // only a line that waits needs the moment after the press
  function NOTELINE() {
    var h = $('pgNote'); if (!h) { var b = $('pgBody'); if (!b || !b.parentNode) return; h = mk('div', 'pg-note rp-skip'); h.id = 'pgNote'; b.parentNode.insertBefore(h, b); } h.textContent = ''; var x = NOTES[0]; if (x && x.el) { h.setAttribute('role', 'status'); x.el.removeAttribute('style'); x.el.className = 'pg-note-in'; var s0 = x.el.querySelector('span'); if (s0) s0.title = s0.textContent; h.appendChild(x.el); } else if (x) { h.setAttribute('role', x.bad ? 'alert' : 'status'); var t = mk('span', 'pg-note-t'); t.textContent = x.text; t.title = x.text; h.appendChild(t); (x.actions || []).forEach(function (a) { var q = mk('button', 'wts-b'); q.type = 'button'; q.textContent = a.label; if (a.why) { q.disabled = true; q.title = a.why; } q.addEventListener('click', a.run); h.appendChild(q); }); var c = mk('button', 'wts-b wts-b--ic', '×'); c.type = 'button'; c.setAttribute('aria-label', 'Close'); c.addEventListener('click', function () { NOTE(x.id); }); h.appendChild(c); } REFIT();
  }

  NOTE.has = function (id) { return NOTES.some(function (x) { return x.id === id; }); };      // a waiting note is not on the page: ask the list, not the document

  // ── one function decides everything that hangs on size: width class, height class, bars, strips, what stays in view, free height ──
  function fixed(b) { b = b || $('pgBody'); var t = b && b.querySelector('.wts-top'); if (!t) return null; return b.classList.contains('wts-loose') ? t.querySelector('.wts-bar') : t; }
  function typing() { var a = D.activeElement; return !!(a && /^(INPUT|SELECT|TEXTAREA)$/.test(a.tagName) && mq('(pointer:coarse)')); }
  function WELLS() {                                   // the well list stands in the logo bar while that bar is there (phone upright), else in the header
    var w = $('wts_well_host'), bar = $('mobHeader'), more = $('pgMoreBtn'), up = mq('(max-width:768px) and (min-height:481px)'); if (!w || !bar || !more || (w.parentNode === bar) === up) return;
    if (up) bar.appendChild(w); else more.parentNode.insertBefore(w, more); bar.classList.toggle('has-well', up);
  }
  function LAYOUT() { if (HELD) { WISH = true; return; } LAY(); var m = HAS && D.querySelector('.wts-msg'); if (m) SEAT(m); }
  // WTS_ui.layout.hold(fn): a page that mounts several lists of tabs measures once, at the end, and not after each of them. Inside, a wish for a layout is only noted.
  var HELD = 0, WISH = false, HLIST = [], HEVT = null;
  function told(d) { if (HELD) { HEVT = d; return; } D.dispatchEvent(new CustomEvent('wts:pane-changed', { detail: d })); }      // several lists at once: one message, the last one
  LAYOUT.held = function () { return HELD > 0; };
  LAYOUT.hold = function (fn, late) {                  // late: a page that is being drawn; the app asks for the layout itself when the page stands, so nothing is measured here
    HELD++; try { return fn(); } finally { if (!--HELD) { var l = HLIST, w = WISH, d = HEVT; HLIST = []; WISH = false; HEVT = null; if (!late) { if (w) LAYOUT(); l.forEach(function (x) { if (here(x[0]) && !x[0].closest('.wts-row2,.wts-bar') && x[1].getAttribute('aria-selected') === 'true') { intoSight(x[0], x[1]); x[0].__slide(); } }); if (d) told(d); } } }
  };
  function LAY() {
    WELLS(); var m = MAIN(), b = $('pgBody'); if (!m || !b) return;
    var w = real(m) ? m.clientWidth : 1200, kw = w >= 1160 ? 'xl' : w >= 1000 ? 'l' : w >= 600 ? 'm' : 's', h = G.innerHeight || 900, kh = h <= 520 ? 'min' : h < 700 ? 'low' : 'ok';
    if (m.getAttribute('data-w') !== kw) { m.setAttribute('data-w', kw); closeMenus(); }
    if (m.getAttribute('data-h') !== kh && !typing()) m.setAttribute('data-h', kh); TITLE(kw);                  // the screen keyboard makes the window low: not while someone types
    var t = b.querySelector('.wts-top'); if (!t) { b.classList.remove('wts-loose'); css(b, '--wts-stick', null); css(b, '--wts-room', room() + 'px'); return; }
    TIDY(); STRIPS.forEach(function (s) { if (here(s.el)) s.layout(); }); BAR(t.querySelector('.wts-bar')); [].forEach.call(b.querySelectorAll('.wts-row2'), function (r) { if (!r.closest('.wts-pane-off')) BAR(r); });      // a row in a closed pane is measured when its tab opens (every opening asks for a layout)
    [].forEach.call(b.querySelectorAll('.wts-tabs'), function (l) { if (l.__slide && !l.closest('.wts-pane-off')) l.__slide(); });
    b.classList.remove('wts-loose'); if (kw === 's' || kh === 'min' || t.offsetHeight > .3 * b.clientHeight) b.classList.add('wts-loose');
    var f = fixed(b); css(b, '--wts-stick', (f ? f.offsetHeight - 10 : 0) + 'px'); css(b, '--wts-room', room() + 'px');
  }
  function TITLE(kw) {                                 // where the title does not fit, and on a narrow page, the header shows the short name of the menu row (data-short); the text itself never changes
    var h = $('pgTitle'); if (!h || !h.classList) return; h.classList.remove('is-short'); if (h.getAttribute('data-short') && (kw === 's' || h.scrollWidth > h.clientWidth + 1)) h.classList.add('is-short');
    MARK();
  }
  // the mark beside the title: where "⚠ Inputs changed" has no room it says "⚠ Old". The words in the page and the tooltip stay (the host writes them), only what is seen gets shorter.
  function MARK() { var c = $('pgStaleChip'); if (!c || !c.classList || !real(c)) return; c.classList.remove('is-brief'); if (c.scrollWidth > c.clientWidth + 1) c.classList.add('is-brief'); }
  function MARKS() {
    var h = $('pgTitle'), host = h && h.parentNode, s; if (!HAS || !host || host.nodeType !== 1 || !G.MutationObserver || !D.head || !D.head.appendChild) return;
    s = D.createElement('style'); s.textContent = '.page-header .v5-stale-chip.is-brief{font-size:0;min-width:58px}.page-header .v5-stale-chip.is-brief::before{content:"\\26A0  Old";font-size:11px;line-height:18px}'; D.head.appendChild(s);
    new G.MutationObserver(MARK).observe(host, { childList: true });
  }
  var PANE = '[data-wts-pane],[data-wts-sub],[data-wts-view]';
  function over(el, body) {                            // what stands over el: inside its own pane, and what stands over that pane and belongs to no tab (small tabs, a heading, padding), up to the box of the panes
    var Y = function (e) { return e.getBoundingClientRect().top; }, px = function (e, p) { return Math.max(0, parseFloat(cs(e)[p]) || 0); }, a = el.closest(PANE), b = $('pgBody'), h, x, s, shut = [];
    if (!a) return body ? Y(el) - Y(body) : Y(el) - Y(b) + b.scrollTop - px(b, 'paddingTop');
    for (x = a; x && x !== body && x !== b; x = x.parentElement) if (x.classList.contains('wts-pane-off')) { x.classList.remove('wts-pane-off'); shut.push(x); }      // measured as if open: a closed pane has no padding
    h = Y(el) - Y(a);
    for (x = a; x && x !== body && x !== b; x = x.parentElement) {
      for (s = x.previousElementSibling; s; s = s.previousElementSibling) if (!s.matches(PANE) && !s.matches('.wts-top') && s.offsetHeight && s.getBoundingClientRect().bottom <= Y(x) + 1) h += s.offsetHeight + px(s, 'marginBottom');
      if (x.parentElement !== body && x.parentElement !== b) h += px(x.parentElement, 'paddingTop') + px(x.parentElement, 'borderTopWidth');
    }
    shut.forEach(function (e) { e.classList.add('wts-pane-off'); }); return h;
  }
  // Free height of a tab, the same whichever tab is open: from the lower edge of the module top to the lower edge of the page. With an element its place inside its own pane is taken off (works in a closed pane too).
  function room(el, o) {
    if (el && el.nodeType !== 1) { o = el; el = null; } o = o || {}; var b = $('pgBody'); if (!b) return o.min || 0;
    var B = b.getBoundingClientRect(), pb = parseFloat(cs(b).paddingBottom) || 0, t = b.querySelector('.wts-top'), body = b.querySelector('.wts-body') || (t && t.nextElementSibling), y0;
    if (body) { y0 = (body.getBoundingClientRect().top + b.scrollTop) - B.top; } else y0 = parseFloat(cs(b).paddingTop) || 0;
    var off = o.above || 0; if (el) off += over(el, body);
    return Math.max(o.min || 0, Math.min(o.max || 1e5, Math.floor(b.clientHeight - y0 - pb - off - (o.below || 0))));
  }
  var pend = 0; function REFIT() { if (pend) return; pend = 1; requestAnimationFrame(function () { pend = 0; G.dispatchEvent(new Event('resize')); }); }                    // one 'resize' in the next frame, however often it is called

  // ── what is no longer on the page is forgotten; one listener per event on document for all lists, strips, folds and menus ──
  function TIDY(all) {                                 // while a page builds itself a part may not be on the page yet: it is forgotten only after it was there once; at a page change (all) everything that is not there
    function stay(x, e) { if (here(e)) { x.__on = true; return true; } return !all && !x.__on; }
    SETS = SETS.filter(function (s) { if (stay(s, s.root)) return true; if (s._mo) s._mo.disconnect(); return false; });
    STRIPS = STRIPS.filter(function (s) { return stay(s, s.el); }); FOLDS = FOLDS.filter(function (f) { return stay(f, f.el); }); MENUS = MENUS.filter(function (m) { return stay(m, m.btn); });
  }

  // ── a refused entry: the value from before comes back and the reason stands at the field; its tab gets a ✗ until the field is changed again ──
  var LASTF = null, REFUSED = null, refusing = false;                    // LASTF: the field that has the focus, its value now, the one before the last finished entry, and whether something was typed since
  function track(e, done) {                            // focusin and 'change' of a field of the page (the entry box is no field of the page)
    var t = e.target; if (!t || !t.matches || !t.matches('input,select') || !t.closest('#pgBody')) return;
    if (REFUSED && done && !mine && REFUSED.el === t) { REFUSED.P.mark(REFUSED.id, REFUSED.st, REFUSED.why); REFUSED = null; }
    if (done && LASTF && LASTF.el === t) { LASTF.prev = LASTF.now; LASTF.now = grab(t); LASTF.typed = false; } else if (!done || !LASTF || LASTF.el !== t) LASTF = { el: t, prev: null, now: grab(t) };
  }
  function grab(t) { return { v: shown(t), memo: memo(t) }; }
  // "Wellhead pressure goes from 0 to 3,000 psig" and 4444 typed → "WHP 4444 (goes from 0 to 3,000 psig)"
  function lost(el, text) { var m = /^(.*?)\s+((?:goes from|has to be|must be|must|needs|cannot|is|takes)\b[\s\S]*)$/.exec(text), l = el.closest('.fg-item'), n; l = l && l.querySelector('label'); n = (l && l.getAttribute('data-short')) || (m && m[1]) || ''; return (n ? n + ' ' : '') + (shown(el) === '' ? 'empty' : num(shown(el))) + ' (' + (m ? m[2] : text) + ')'; }
  function REFUSE(el, text) {
    if (!el || refusing) return; SAIDNO = { el: el, press: PRESS, say: lost(el, text) }; if (LEFT) LEFT.push(SAIDNO.say); var s = STRIPS.filter(function (x) { return x.el.contains(el); })[0], b = s && s.together && s.drop(el.id || el.getAttribute('data-k')) || s &&      /* a cell that waits goes back to the value that is set */ s.was.filter(function (w) { return w.el === el; })[0] || (LASTF && LASTF.el === el ? LASTF.prev : null);
    refusing = true; try { giveBack(el, b, true); } finally { refusing = false; } LASTF = { el: el, prev: null, now: grab(el) }; if (s) { s.clear(el); s.bad = true; }
    el.__again = true; if (D.activeElement === el && el.select) el.select();      // what is typed next replaces the old value; so does the next press into the field
    if (units()) units().entryNote(el, text); SAY(text);
    var P = SETS.filter(function (x) { return !x.sub && x.mark && x.marked && x.root.contains(el); })[0], id = P && P.paneOf(el);
    if (id) { var was = P.marked(id); REFUSED = { el: el, P: P, id: id, st: was.st, why: was.why }; P.mark(id, 'bad', text); }
  }

  // ── take values of another page ──────────────────────────────────────
  // WTS_ui.take({title, from, rows:[{id, label, now, next, value}], done, each}): a box in the middle of the window, one tick per row. value = the stored
  // (Field units) value or the option of a list; null = "not known there", greyed and never written; rows whose two texts are equal are not listed.
  // Lists and ticks are written first (each sends its 'change', a page may show other fields for it), then all numbers, then the last number sends one
  // 'input' + 'change': one calculation. A page that stores field by field asks for `each: true`.
  // why = the reason of a greyed row; write(rows) = the page writes the ticked rows itself (tables), with its own message and Undo.
  var TAKEBOX = null;
  function TAKE(o) {
    if (!HAS) return null; if (TAKEBOX) TAKEBOX.close(); closeMenus();
    var rows = (o.rows || []).filter(function (r) { return r && !(r.value != null && String(r.now) === String(r.next)); }), can = function (r) { return r.value != null; }, back = D.activeElement;
    if (!rows.some(can)) { DONE(rows.length ? 'Nothing to take: the values are not known there' : 'Nothing to take: the values are the same'); return null; }
    var ov = mk('div', 'wts-take-ov rp-skip'), b = mk('div', 'wts-take'), h = mk('h3', 'wts-take-h'), T = mk('div', 'wts-take-l'), f = mk('div', 'wts-take-f'), go = mk('button', 'wts-b wts-b--main'), no = mk('button', 'wts-b', 'Cancel');
    ov.setAttribute('data-rp-nosnap', ''); ov.setAttribute('data-no-persist', ''); b.setAttribute('role', 'dialog'); b.setAttribute('aria-modal', 'true'); b.setAttribute('aria-labelledby', 'wts_take_h'); h.id = 'wts_take_h'; h.textContent = o.title || 'Take values'; go.type = no.type = 'button';
    rows.forEach(function (r) {
      var l = mk('label', 'wts-take-r' + (can(r) ? '' : ' is-off'), '<input type="checkbox"><span></span><s></s><b></b>'), c = l.children; c[0].checked = can(r); c[0].disabled = !can(r); c[1].textContent = r.label; c[2].textContent = r.now == null || r.now === '' ? '–' : num(String(r.now)); c[3].textContent = can(r) ? num(String(r.next)) : r.why || 'not known there'; r.__box = c[0]; T.appendChild(l);
    });
    function picked() { return rows.filter(function (r) { return can(r) && r.__box.checked; }); }
    function count() { var n = picked().length; go.textContent = 'Take ' + n + (n === 1 ? ' value' : ' values'); go.disabled = !n; }
    function close() { TAKEBOX = null; ov.remove(); if (back && back.focus && here(back)) back.focus({ preventScroll: true }); }
    T.addEventListener('change', count); no.addEventListener('click', close); go.addEventListener('click', function () { var l = picked(); close(); if (o.write) o.write(l); else write(l, o); });
    ov.addEventListener('pointerdown', function (e) { if (e.target === ov) close(); });
    b.addEventListener('keydown', function (e) { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); return; } if (e.key !== 'Tab') return; var a = [].filter.call(b.querySelectorAll('input,button'), function (x) { return !x.disabled; }), k = a.indexOf(D.activeElement); if (k === (e.shiftKey ? 0 : a.length - 1)) { e.preventDefault(); a[e.shiftKey ? a.length - 1 : 0].focus(); } });
    f.appendChild(no); f.appendChild(go); b.appendChild(h); b.appendChild(T); b.appendChild(f); ov.appendChild(b); D.body.appendChild(ov); count(); go.focus({ preventScroll: true }); return (TAKEBOX = { el: ov, close: close });
  }
  function send(e, both) { e.dispatchEvent(new Event('input', { bubbles: true })); if (both) e.dispatchEvent(new Event('change', { bubbles: true })); }
  function setAll(l, one, eachOne) {                   // one(entry) writes a field; lists first, then the numbers with one calculation
    var isBox = function (e) { return e.type === 'checkbox'; }, first = l.filter(function (x) { return x.e.tagName === 'SELECT' || isBox(x.e); }), rest = l.filter(function (x) { return first.indexOf(x) < 0; });
    first.forEach(function (x) { x.e = $(x.id) || x.e; one(x); send(x.e, true); }); rest.forEach(function (x) { x.e = $(x.id) || x.e; one(x); if (eachOne) send(x.e, true); }); if (rest.length && !eachOne) send(rest[rest.length - 1].e, true);
  }
  function write(rows, o) {
    var U = G.WTS_units, l = rows.map(function (r) { var e = $(r.id); return e ? { id: r.id, e: e, value: r.value, was: e.type === 'checkbox' ? { on: e.checked } : grab(e) } : null; }).filter(Boolean); if (!l.length) return 0;
    setAll(l, function (x) { if (x.e.type === 'checkbox') x.e.checked = !!x.value; else if (x.e.tagName === 'SELECT') x.e.value = String(x.value); else if (!(U && U.applyCanonical && U.applyCanonical(x.e, x.value) !== null)) put(x.e, String(x.value)); }, o.each);
    if (o.done) o.done(l.length);
    var from = o.from || String(o.title || '').replace(/^From\s+/i, '').replace(/,.*$/, '');
    DONE(l.length + (l.length === 1 ? ' value' : ' values') + ' taken' + (from ? ' from ' + from : ''), { undo: function () {
      setAll(l, function (x) { if (x.e.type === 'checkbox') x.e.checked = x.was.on; else if (x.e.tagName === 'SELECT') x.e.value = x.was.v; else giveBack(x.e, x.was); }, o.each); if (o.done) o.done(-l.length);
    } });
    return l.length;
  }
  var SRC = [], WORKED = {};                           // WTS_takeFrom: what each page can give away; WORKED: worked out aside once for this well
  if (HAS) ['wts:project-new', 'wts:project-loaded', 'wts:well-changed'].forEach(function (t) { D.addEventListener(t, function () { WORKED = {}; }); });
  var TAKEFROM = {
    register: function (s) { SRC = SRC.filter(function (x) { return x.id !== s.id; }); SRC.push(s); return s; },
    menu: function (r) {                               // rows for WTS_ui.menu; a source without a result is greyed and says why
      return SRC.filter(function (s) { return (s.to || []).indexOf(r) >= 0; }).map(function (s) {
        var out = null; if (s.page && !(s.page === 'wts' ? G.WTS_lastCalc : G.WTS_state && G.WTS_state[s.page]) && typeof G.WTS_workOut === 'function') out = s.page in WORKED ? WORKED[s.page] : (WORKED[s.page] = G.WTS_workOut(s.page));      // page: the page the values come from. Not opened since the start of the app: worked out now from what it has stored (6.6)
        var q; try { q = s.ready ? s.ready(r) : { ok: true }; } catch (e) { q = { ok: false, why: 'Not ready' }; } q = q || { ok: false, why: 'Nothing yet' };
        return { id: s.id, label: s.label, hint: s.hint + (q.when ? ' · ' + q.when : ''), why: q.ok ? null : out === false ? 'Open ' + s.label + ' once: it is worked out there' : q.why || 'No result yet', run: function () { if (s.run) s.run(r); else TAKE({ title: 'From ' + s.label + (q.when ? ', ' + q.when : ''), from: s.label, rows: s.rows(r), done: s.done, each: s.each }); } };
      });
    }
  };

  // ── the left menu: shown or hidden (3.3) ─────────────────────────────
  var SIDE = (function () {
    var KEY = 'wts_ui_nav_hidden', held = false, lastW = G.innerWidth || 1280, wide = lastW > 768;
    function ready() { return HAS && !!($('navHideBtn') && $('navOpenBtn') && $('sidebar')); }
    function want() { var s = ls(KEY); return s === null || s === undefined ? (G.innerWidth || 1280) < 1000 || (G.innerHeight || 800) <= 480 : s === '1'; }      // no choice stored: hidden when the window is under 1,000 px wide or at most 480 px high
    function st() { var c = HAS && D.body.classList; return { off: !!c && c.contains('nav-off'), pop: !!c && c.contains('nav-pop'), held: held }; }
    function paint() { var s = st(), h = $('navHideBtn'), o = $('navOpenBtn'); h.title = s.off ? 'Keep the menu open' : 'Hide the menu'; h.setAttribute('aria-label', h.title); o.setAttribute('aria-expanded', s.pop ? 'true' : 'false'); }
    function set(off) { if (!ready()) return; D.body.classList.toggle('nav-off', off); D.body.classList.remove('nav-pop'); paint(); REFIT(); }
    var M = {
      hide: function () { if (!ready()) return; ls(KEY, '1'); set(true); }, show: function () { if (!ready()) return; held = false; ls(KEY, '0'); set(false); },
      hold: function (on) { held = !!on; set(held || want()); },
      pop: function (on, byKey) { if (!ready() || !st().off) return; if (on && !st().pop && G.WTS_menuClear) G.WTS_menuClear(); D.body.classList.toggle('nav-pop', !!on); paint(); var f = $('sb_search'), a = D.activeElement; if (!on && a && a.blur && $('sidebar').contains(a)) a.blur(); if (on && f && (byKey || mq('(pointer:fine)'))) f.focus(); },
      state: st, ready: ready
    };
    M._init = function () {
      if (!ready() || M._on) return; M._on = true; var h = $('navHideBtn'), o = $('navOpenBtn'), sb = $('sidebar'), ov = $('sidebarOverlay');
      if (ov) ov.addEventListener('click', function () { if (st().pop) M.pop(false); });      // the clear layer beside the open menu takes the press: nothing under it is pressed
      h.addEventListener('click', function () { if (st().off) M.show(); else { M.hide(); o.focus({ preventScroll: true }); } });
      o.addEventListener('click', function (e) { e.stopPropagation(); if ((G.innerWidth || 1280) <= 768) { if (G.toggleMobileSidebar) G.toggleMobileSidebar(); return; } M.pop(!st().pop, e.detail === 0); });
      sb.addEventListener('focusout', function (e) { if (st().pop && e.relatedTarget && !sb.contains(e.relatedTarget)) M.pop(false); });      // Tab leaves the menu that lies over the page: it closes
      if (want()) D.body.classList.add('nav-off'); paint();
    };
    M._turn = function () {                            // the device was turned; never when only the height changes (screen keyboard), never while a field has the focus
      if (!ready()) return; var big = (G.innerWidth || 1280) > 768, a, ov = $('sidebarOverlay');
      if (big !== wide) { wide = big; if (wide && ov && ov.classList.contains('show') && G.closeMobileSidebar) G.closeMobileSidebar(); if (!wide) M.pop(false); }      // the drawer of the phone and the menu over the page do not outlive their form
      if (G.innerWidth === lastW) return;
      a = D.activeElement; if (a && /^(INPUT|SELECT|TEXTAREA)$/.test(a.tagName)) return; lastW = G.innerWidth; var s = ls(KEY); if ((s === null || s === undefined) && !held) { var w = want(); if (w !== st().off) set(w); }
    };
    M._page = function () { if (!st().pop) return; M.pop(false); var g = $('pgBody'); if (g) g.focus({ preventScroll: true }); };
    return M;
  })();

  // ── the header (3.2): rows of the modules, short title, commands, the mark in Save ──
  var HEADER = (function () {
    var ITEMS = {}, H = {}, KEY = 'wtspref_file_state', FS = null, pend = {}, all = true, touched = false, timer = 0, waits = false;
    H.items = function (r, o) { ITEMS[r] = o || {}; };                                                   // {file, first, export: function () → rows, only}
    H.rows = function (r, which) { var f = ITEMS[r] && ITEMS[r][which]; try { return f ? f() || [] : []; } catch (e) { return []; } };
    H.only = function (r) { return !!(ITEMS[r] && ITEMS[r].only); };
    H.page = function (r) {                            // called when the page has written its title
      var h = $('pgTitle'), s = $('pgSub'), m = MAIN(), hub = $('hubTabs'); if (!h || !h.setAttribute || !m) return;
      var short = typeof __hubLabel === 'function' ? __hubLabel(r) : ''; if (short && short !== r && short.length < h.textContent.length) h.setAttribute('data-short', short); else h.removeAttribute('data-short');
      h.title = h.textContent + (s && s.textContent ? ' — ' + s.textContent : ''); var on = !!(hub && !hub.classList.contains('hidden')); m.classList.toggle('has-hub', on); if (on) { slide(hub); var now = hub.querySelector('.hub-tab.active'); if (now) inList(hub, now); }
      var p = D.querySelector('#exportBtns [data-pdf]'); if (p) { var f = H.rows(r, 'first')[0]; p.title = f && /pdf/i.test(f.label) ? f.label : 'Report as PDF'; }
      H.saveState();
    };
    // The menus of the header. Their markup stands in the page (PDF, units, ⋯) or comes from its module (Save, well, Quick Report).
    function groups(panel, r, list) {                  // the module's rows, asked again at every opening: {role: which}
      Object.keys(list).forEach(function (k) { var g = panel.querySelector('[data-role="' + k + '"]'); if (!g) return; var l = H.rows(r, list[k]); ROWS(g, l.length ? [].concat(l[0].head ? l : k === 'file' ? [{ head: pageName(r) }].concat(l) : l, k === 'export' ? [] : [{ sep: true }]) : [], { close: closeMenus, open: function () { groups(panel, r, list); } }); if (l.length && k === 'export' && !H.only(r)) g.insertBefore(mk('hr', 'wts-sep'), g.firstChild);      /* rows that stand in place of the common ones need no line above them */ g.hidden = !l.length; });
      var c = panel.querySelector('[data-role="common"]'); if (c) c.hidden = H.only(r);
    }
    function pageName(r) { return typeof __hubLabel === 'function' ? __hubLabel(r) : r; }
    H.fill = function () { var r = route(), p = $('pgExportPanel'), f = D.querySelector('[data-wts-project-toolbar] .wts-file-p'); if (p) groups(p, r, { first: 'first', export: 'export' }); if (f) groups(f, r, { file: 'file' }); var y = $('pgWhyBtn'), x = $('pgExplainBtn'); if (y) y.hidden = !x || x.hidden; H.saveState(); };
    H._init = function () {
      var ub = $('pgUnitsBtn'), eb = $('pgExportBtn'), mb = $('pgMoreBtn'), rest = $('pgRest'), ph = D.querySelector('.page-header'), wb = $('pgWellBtn'), q = $('pgHelpBtn'), PICK = '.wts-row,.wts-b--l,.v5-hdr-btn,[data-wts-qr-tpl],[data-role=items] [role=menu] button';
      if (ub && $('pgUnitsPanel')) MENU(ub, $('pgUnitsPanel'), { group: true });
      if (eb && $('pgExportPanel')) MENU(eb, $('pgExportPanel'), { pick: '.wts-row', onOpen: H.fill });
      if (mb && rest && ph) { MENU(mb, rest, { group: true, isOpen: function () { return ph.classList.contains('ph-more'); }, show: function (on) { ph.classList.toggle('ph-more', on); }, onOpen: H.fill, pick: PICK.split(',').map(function (s) { return s + ':not([data-act=save])'; }).join(',') }); }
      if (wb) wb.addEventListener('click', function (e) { e.stopPropagation(); var b = $('wts_well_menu_btn'); if (b) b.click(); });
      if ($('pgWhyBtn')) $('pgWhyBtn').addEventListener('click', function () { var x = $('pgExplainBtn'); if (x) x.click(); });      // no room for "Why?" beside the title of a phone
      if (q && q.parentNode) {                         // a low window has no line for the hub tabs: they are a ▾ behind the title
        var m = mk('span', 'wts-m pg-hub-m', '<button type="button" class="wts-b pg-hub" aria-label="Other pages of this group" title="Other pages of this group"><span aria-hidden="true">▾</span></button><div class="wts-p wts-p--l"></div>'); q.parentNode.insertBefore(m, q);
        MENU(m.firstChild, m.lastChild, { rows: function () { return [].map.call(D.querySelectorAll('#hubTabs .hub-tab'), function (t) { return { label: t.textContent, checked: t.classList.contains('active'), run: function () { t.click(); } }; }); } });
      }
    };
    // the word in the button: "Saved" for 4 s, "Not saved" until the next action; the reason stands in the reminder line
    var failed = null, sT = 0, full = false, FULL = 'Device storage is full: some changes were not saved on this device. Press Save to keep a copy of your work.';
    function word(t) { var b = saveBtn(), s = b && b.querySelector('[data-role="savetxt"]'); if (!s) return; s.textContent = t; b.classList.toggle('is-err', !!failed); }
    function saveBtn() { return HAS ? D.querySelector('[data-wts-project-toolbar] [data-act="save"]') : null; }
    H.saved = function () { H.failed(null); word('Saved'); if (sT) clearTimeout(sT); sT = setTimeout(function () { sT = 0; if (!failed) word('Save'); }, 4000); };
    H.failed = function (why) { if ((why || null) === failed) return; failed = why || null; word(failed ? 'Not saved' : 'Save'); NOTE(failed ? { id: 'wtsNotSaved', text: failed, bad: true, first: true, keep: true } : 'wtsNotSaved'); H.saveState(); };

    // The Units menu, wherever it stands now: under its own button, or open inside the ⋯ panel of a narrow page
    H.openUnits = function (id) {
      var b = $('pgUnitsBtn'), m = $('pgMoreBtn'), e = $(id || 'wts_units_imperial'); if (b && b.getClientRects().length || !m || !m.getClientRects().length) { if (b && b.getAttribute('aria-expanded') !== 'true') b.click(); } else if (m.getAttribute('aria-expanded') !== 'true') m.click();
      if (e) e.focus(); return !!e;
    };
    // Once per device: where the buttons of the header went. A new line in the reminder line; it goes with × or "Show me".
    H.hint = function () {
      if (ls('wtspref_ui63_hint') || !$('pgBody')) return false; ls('wtspref_ui63_hint', '1'); var small = (G.innerWidth || 1280) <= 768;
      NOTE({ id: 'ui63', keep: true, text: small ? 'Save, units, PDF and reports now stand behind ⋯ at the top. The search there finds every page and every field.' : 'Save, units, PDF and reports now stand in one line at the top. ' + (SIDE.ready() && SIDE.state().off ? 'The menu is behind ☰.' : 'The small icon beside the logo hides the menu.') + (mq('(pointer:coarse)') ? ' The search behind ⚲ finds every page and every field.' : ' Ctrl+K finds every page and every field.'),
        actions: [{ label: 'Show me', run: function () { NOTE('ui63'); var W = G.WTS_help; if (W && W.open) W.open('start', { section: 'screen' }); } }] }); return true;
    };

    // every command of the header; the search box lists exactly these (its present ids stay)
    function press(q) { var b = D.querySelector(q); if (b) b.click(); return !!b; }
    function file(a) { return function () { return press('[data-wts-project-toolbar] [data-act="' + a + '"]'); }; }
    function call(n) { return function () { if (typeof G[n] === 'function') return G[n](); }; }
    function well(a) { return function () { var m = $('wts_well_menu'); if (m && m.hidden !== false) press('#wts_well_menu_btn'); return press('#wts_well_menu [data-mw="' + a + '"]'); }; }
    function sys(s) { return function () { if (G.WTS_units) G.WTS_units.setSystem(s); }; }
    H.table = function () {
      var N = function (r) { if (G.WTS_nav) G.WTS_nav(r); };
      return [
        { id: 'save', label: 'Save project', keywords: ['file', 'download'], run: file('save') },
        { id: 'saveAs', label: 'Save project as…', keywords: ['file', 'download', 'copy'], run: file('saveas') },
        { id: 'open', label: 'Open project', keywords: ['file', 'load'], run: file('open') },
        { id: 'new', label: 'New project', keywords: ['file', 'clear', 'start'], run: file('new') },
        { id: 'pdf', label: 'Report as PDF', keywords: ['export', 'print', 'report'], run: call('exportPagePDF') },
        { id: 'workbook', label: 'Workbook (.xlsx)', keywords: ['export', 'table', 'xlsx'], run: call('exportPageXLSX') },
        { id: 'charts', label: 'Charts (.png)', keywords: ['export', 'picture', 'png'], run: call('exportPagePNG') },
        { id: 'csv', label: 'CSV table (.csv)', keywords: ['export', 'table', 'csv'], run: call('exportPageCSV') },
        { id: 'json', label: 'JSON data (.json)', keywords: ['export', 'data', 'json'], run: call('exportPageJSON') },
        { id: 'copy', label: 'Copy results', keywords: ['clipboard', 'export', 'text'], run: call('copyPageResults') },
        { id: 'quickReport', label: 'Quick Report', keywords: ['report', 'pdf', 'export'], run: function () { return press('#wts_quick_report_host button'); } },
        { id: 'templates', label: 'Report templates', keywords: ['report', 'template', 'daily', 'final'], run: function () { if (G.WTS_reportTemplates) G.WTS_reportTemplates.openPicker(); } },
        { id: 'switchWell', label: 'Switch well', keywords: ['well', 'multi-well'], run: function () { N('wells'); } },
        { id: 'newWell', label: 'New well', keywords: ['well', 'add'], run: well('new') },
        { id: 'renameWell', label: 'Rename well', keywords: ['well', 'name'], run: well('rename') },
        { id: 'compareWells', label: 'Compare wells', keywords: ['well', 'comparison'], run: function () { N('wells'); } },
        { id: 'fieldUnits', label: 'Field units', keywords: ['imperial', 'psi', 'units'], run: sys('imperial') },
        { id: 'metric', label: 'Metric units', keywords: ['si', 'kpa', 'units'], run: sys('metric') },
        { id: 'units', label: 'Switch units (Field units / Metric)', keywords: ['metric', 'imperial', 'si', 'units'], run: function () { var U = G.WTS_units; if (U) U.setSystem(U.getSystem() === 'metric' ? 'imperial' : 'metric'); } },
        { id: 'standard', label: 'Standard conditions of gas', keywords: ['base', '60', '14.696', '15', 'units'], run: function () { H.openUnits('wts_base_select'); } },
        { id: 'patm', label: 'Site atmospheric pressure', keywords: ['psia', 'barometer', 'altitude', 'absolute', 'units'], run: function () { H.openUnits('wtsSetPatm'); } },
        { id: 'decimalComma', label: 'Decimal comma on / off', keywords: ['1,5', 'number format', 'comma'], run: function () { var A = G.WTS_a11y; if (A && A.decimalComma) A.decimalComma(!A.decimalComma()); } },
        { id: 'menu', label: 'Hide or show the menu', keywords: ['sidebar', 'navigation', 'full width'], run: function () { if ((G.innerWidth || 1280) <= 768) return press('#mobBurger'); if (SIDE.state().off) SIDE.show(); else SIDE.hide(); } },
        { id: 'analyse', label: 'Analyse (PRiSM)', keywords: ['prism', 'interpret', 'build-up', 'pta'], run: function () { N('prism'); if (typeof G.PRiSM_analyse === 'function') { try { G.PRiSM_analyse(); } catch (e) { /* no data yet */ } } } },
        { id: 'settings', label: 'Settings', keywords: ['preferences', 'storage', 'offline', 'methods', 'analytics', 'cloud'], run: function () { if (G.WTS_shell && G.WTS_shell.openSettings) G.WTS_shell.openSettings(); else press('#wtsSetBtn'); } },
        { id: 'helpPage', label: 'Help for this page', keywords: ['guide', 'f1', 'explain'], run: function () { var h = G.WTS_help; if (h && h.dock && h.dock.isOpen()) return h.dock.open(null); if (h && h.openCurrent) return h.openCurrent(); return press('#pgHelpBtn'); } },
        { id: 'help', label: 'Help', keywords: ['guide', 'manual'], run: function () { N('help'); } }
      ];
    };

    // The mark in Save: equal to the project file or changed since. Contents are compared, not writes: a page that only stores its defaults when it is
    // opened leaves the file equal. One checksum per key that goes into a project file (the parked wells count as one), without times.
    var NOT = /^(wts_base_auto|wts_report_snapshots|wts_mw_results)$|_m\d+$/, STAMP = /^(t|ts|at|savedAt|updated|updatedAt|modified|created|captured)$/;
    function hash(s) { var a = 0xdeadbeef, b = 0x41c6ce57, i, c; for (i = 0; i < s.length; i++) { c = s.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); } a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909); b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909); return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36); }
    function plain(s) { if (!/^\s*[{[]/.test(s)) return s; try { return JSON.stringify(JSON.parse(s), function (k, v) { return STAMP.test(k) && ((typeof v === 'number' && v > 1e12) || (typeof v === 'string' && /^\d{4}-\d\d-\d\dT/.test(v))) ? undefined : v; }); } catch (e) { return s; } }
    function I() { var P = G.WTS_project; return P && P._internals && P._internals.isProjectKey ? P._internals : null; }
    // A value of a well is counted under its well ('w2/wts_page_choke'), wherever it is kept: with the pages while the well is open, in its parked copy
    // else. So looking at another well and coming back is no change. 'wells' = the names, fields and pads.
    var ACT = null, PARK = null;
    function act() { if (ACT) return ACT; try { return String(G.WTS_wells.active()); } catch (e) { return 'w1'; } }
    function ofWell(k) { try { return !!G.WTS_wells._isWellKey(k); } catch (e) { return false; } }
    function name(k) { return I().isWellsKey(k) ? 'wells' : ofWell(k) ? act() + '/' + k : k; }
    function wellsNow() { ACT = act(); PARK = null; try { PARK = (I().modules().wells || { read: function () { return null; } }).read() || {}; return true; } catch (e) { PARK = {}; return false; } }      // false: the parked wells are still loading
    function parked(id) { var w = ((PARK && PARK.wells) || []).filter(function (x) { return x.id === id; })[0]; return (w && w.data && w.data.keys) || {}; }
    function text(id, k) { return id === null || id === act() ? I().value(k) : parked(id)[k]; }
    function lost(named) { var i = I(), L = G.WTS_lsLost; return i && L ? L.keys(named).filter(function (k) { return i.isProjectKey(k) && !NOT.test(k); }) : []; }
    function sum(n) {
      var p = n.indexOf('/'), id = p > 0 ? n.slice(0, p) : null, k = id === null ? n : n.slice(p + 1), v = null;
      try { v = k === 'wells' ? (PARK && PARK.wells ? JSON.stringify([PARK.wells.map(function (w) { return [w.id, w.name, w.parent || '']; }), PARK.tree || 0]) : null) : text(id, k); } catch (e) { v = null; }
      return v == null || v === 'null' || twin(id, k, v) ? '' : hash(plain(String(v)));
    }
    // the older record of a calculator (wts_choke beside wts_page_choke) is written at the first calculation and only repeats fields of the page: it says nothing new
    function twin(id, k, v) {
      if (!/^wts_[a-z0-9]+$/.test(k) || String(v).charAt(0) !== '{') return false; var f; try { f = JSON.parse(text(id, 'wts_page_' + k.slice(4)) || 'null'); v = JSON.parse(v); } catch (e) { return false; }
      f = f && f.f; var n = Object.keys(v); return !!f && n.length > 0 && n.every(function (i) { return f[i] !== undefined && typeof v[i] !== 'object' && (String(f[i]) === String(v[i]) || (v[i] !== '' && +f[i] === +v[i])); });
    }
    function keys() {
      var i = I(), o = {}; if (!i || !i.ls()) return []; i.lost(i.lsKeys(i.ls())).forEach(function (k) { if (i.isProjectKey(k) && !NOT.test(k)) o[name(k)] = 1; });
      ((PARK && PARK.wells) || []).forEach(function (w) { Object.keys(parked(w.id)).forEach(function (k) { if (!NOT.test(k)) o[w.id + '/' + k] = 1; }); }); o.wells = 1; return Object.keys(o);
    }
    function load() { if (FS) return FS; try { FS = JSON.parse(ls(KEY) || 'null'); } catch (e) { FS = null; } if (!FS || typeof FS !== 'object') FS = { name: '', at: null, last: null, sums: null }; FS.changed = {}; return FS; }
    function store() {                                 // when it cannot be kept the older note goes too: it would call the older values equal to the file after a reload
      var s = JSON.stringify({ name: FS.name, at: FS.at, opened: FS.opened, last: FS.last, sums: FS.sums, cloud: FS.cloud }); if (ls(KEY) === s) return; ls(KEY, s); if (ls(KEY) !== s && typeof WTS_lsRemove === 'function') WTS_lsRemove(KEY);
    }
    function look() {                                  // the keys that were written since the last look; the first time all of them
      if (!I()) return; load(); if (timer) { clearTimeout(timer); timer = 0; } var p = pend, every = all; pend = {}; all = false; ACT = PARK = null; if (!FS.sums) { if (FS.last) store(); return; }
      var ks = {}, there = true; if (every || p.wells !== undefined) { there = wellsNow(); keys().concat(Object.keys(FS.sums), Object.keys(FS.changed)).forEach(function (k) { ks[k] = 1; }); } Object.keys(p).forEach(function (k) { ks[k] = 1; });
      if (!there) { all = true; Object.keys(ks).forEach(function (k) { if (k === 'wells' || (k.indexOf('/') > 0 && k.indexOf(ACT + '/') !== 0)) delete ks[k]; }); if (G.WTS_store && !waits) { waits = true; G.WTS_store.init().then(function () { waits = false; H.saveState(); }, function () { /* stays as it is */ }); } }      // just started: the parked wells come from the device store
      Object.keys(ks).forEach(function (k) { if (k.indexOf('/') > 0 && k.indexOf(act() + '/') !== 0 && !PARK) return; var s = sum(k); if (s === (FS.sums[k] || '')) delete FS.changed[k]; else if (p[k] === false && !FS.changed[k]) FS.sums[k] = s; else FS.changed[k] = 1; }); ACT = PARK = null; store();
    }
    H.wrote = function (k) {                           // 'wts:ls-write'
      var i = I(); if (!i || !k || !i.isProjectKey(k) || NOT.test(k)) return; load(); k = name(k); pend[k] = pend[k] || touched; if (touched) FS.last = new Date().toISOString();
      if (!FS.sums || !D.querySelector('[data-wts-project-toolbar] .wts-dot')) return;      // no project file to compare with, or no mark on the page: looked at when somebody asks
      if (timer) clearTimeout(timer); timer = setTimeout(function () { timer = 0; H.saveState(); }, 1000);
    };
    H.lost = function (k) {                            // 'wts:ls-lost': the storage of the device had no room for it
      var i = I(); if (!i || !k || !i.isProjectKey(k) || NOT.test(k)) return; full = true; load(); pend[name(k)] = true; H.failed(FULL); if (timer) clearTimeout(timer); timer = setTimeout(function () { timer = 0; H.saveState(); }, 1000);
    };
    H.cloud = function (d) {                           // 'wts:sync-status' of the web page: the version kept in the account, for the first line of the menu
      load(); var c = d && d.projectId && d.baseRev ? { rev: +d.baseRev || 0, at: d.lastSyncAt || null, dirty: d.state === 'dirty' || (d.state !== 'idle' && !!(FS.cloud && FS.cloud.dirty)) } : null; if (c && d.state === 'signedOut') c.out = true;      // signed out, offline …: nobody compares then, what was known last stays
      if (JSON.stringify(c) === JSON.stringify(FS.cloud || null)) return; FS.cloud = c; store(); H.saveState();
    };
    H.signed = function (st) {                         // 'wts:account-changed' of the web page: the last status of the cloud comes before the sign-out, none after it
      load(); var c = FS.cloud, out = st === 'signedOut'; if (!c || !(out || st === 'signedIn') || !!c.out === out) return; if (out) c.out = true; else delete c.out; store(); H.saveState();
    };
    H.file = function (d) {                            // 'wts:projectfile': {name} after a save, {name, opened, savedAt} after an open, null after New
      load(); var now = new Date().toISOString(), n = d && d.name ? String(d.name) : '', L = G.WTS_lsLost; pend = {}; all = false; if (timer) { clearTimeout(timer); timer = 0; }
      FS = { name: n, at: !n ? null : d.opened ? d.savedAt || now : now, opened: !!(n && d.opened && !d.savedAt), last: null, sums: null, cloud: n ? FS.cloud : null, changed: {} };
      if (n && !d.opened && L) L.written(); if (sT) { clearTimeout(sT); sT = 0; } if (!failed) word('Save');
      if (n && I()) { FS.sums = {}; wellsNow(); keys().forEach(function (k) { FS.sums[k] = sum(k); }); ACT = PARK = null; } store(); H.saveState();
    };
    H.touch = function () { touched = true; };         // a person did something in the page
    H.quiet = function () { touched = false; };        // a page is drawn: what it stores now it stores by itself
    function clock(s) { var d = new Date(s); return isNaN(d) ? '' : (Math.abs(Date.now() - d) > 72e6 ? d.toLocaleDateString('en-GB', d.getFullYear() === new Date().getFullYear() ? { day: 'numeric', month: 'short' } : { day: 'numeric', month: 'short', year: 'numeric' }) + ' ' : '') + d.toTimeString().slice(0, 5); }
    H.saveState = function () {
      look(); load(); var gone = lost(true).length, c = FS.cloud, n = Object.keys(FS.changed).length + gone - lost().length, form = !FS.name ? 'browser' : n ? 'changed' : 'equal', W = G.WTS_wells, w = '';
      try { var a = W && W.active && W.active(), id = a && (a.id || a); w = a && a.name || (W.list().filter(function (x) { return x.id === id; })[0] || {}).name || ''; } catch (e) { w = ''; }
      if (full && !gone) { full = false; if (failed === FULL) H.failed(null); }      // everything found its place after all
      var text = (w ? w + ' · ' : '') + (form === 'browser' ? (c ? 'No project file on this device · Cloud version ' + c.rev + (c.at ? ', ' + clock(c.at) : '') + (c.dirty ? ', changed since' : '') + (c.out ? ', signed out' : '') : 'No project file yet' + (gone ? '' : '. Kept in this browser' + (FS.last ? ', last change ' + clock(FS.last) : ''))) : form === 'equal' ? 'Equal to ' + FS.name + (FS.opened ? ', opened ' : ', saved ') + clock(FS.at) : 'Changed since ' + FS.name + ' of ' + clock(FS.at)) + (gone ? '. This browser could not keep the last changes: its storage is full' : '');
      var b = HAS && D.querySelector('[data-wts-project-toolbar] [data-act="save"]'), dot = b && b.querySelector('.wts-dot');
      if (dot) { dot.className = 'wts-dot' + (form === 'equal' ? ' is-file' : form === 'changed' ? ' is-changed' : ''); b.setAttribute('aria-label', (failed ? 'Not saved. ' : '') + 'Save, ' + (form === 'browser' ? 'no project file yet' : form === 'equal' ? 'equal to the project file' : 'changed since the last project file')); var l = D.querySelector('[data-wts-project-toolbar] .wts-status-l'); if (l) l.textContent = text; }
      return { form: form, name: FS.name, text: text, changed: Object.keys(FS.changed) };
    };
    return H;
  })();

  // ── one listener per event for the whole kit ─────────────────────────
  if (HAS) {
    D.addEventListener('pointerdown', function (e) {   // a tap on plain page area sends no click on some phones
      var t = e.target, ue = t && t.closest ? t.closest('.wts-ue') : null; if (!t || !t.closest) return; if (ue && ue.__wtsFor) t = ue.__wtsFor;      // the entry box stands outside the menu its field is in: a press in it is a press at the field
      MENUS.forEach(function (m) { if (m.isOpen() && !m.panel.contains(t) && !m.btn.contains(t)) m.close(); }); STRIPS.forEach(function (s) { if (here(s.el)) s.outside(t); });
      var am = D.querySelector('.acct-menu'), ab = am && am.parentNode && am.parentNode.querySelector('button[aria-haspopup=menu]'); if (ab && !am.parentNode.contains(t)) ab.click();      // the menu of the account (web page) has no such rule of its own: its button closes it
      if (SIDE.state().pop && !t.closest('#sidebar') && !t.closest('#navOpenBtn') && t.id !== 'sidebarOverlay') SIDE.pop(false);      // on the clear layer the click closes it, or that click would reach the page
      if (ASKED && !ASKED.b.contains(t)) UNASK();
    }, true);
    D.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape') return; var m = MENUS.filter(function (x) { return x.isOpen(); })[0]; if (m) { e.preventDefault(); e.stopPropagation(); m.close(); back(m.btn); return; }
      if (SIDE.state().pop) { SIDE.pop(false); $('navOpenBtn').focus(); }
    }, true);
    function line(t) { return [].some.call(t.childNodes, function (n) { return n.nodeType === 3 && n.nodeValue.trim(); }) || !!t.firstElementChild && [].every.call(t.children, function (c) { return /^inline/.test(cs(c).display); }); }      // a line of text, not a box with things in it
    D.addEventListener('click', function (e) {         // fingers have no tooltip: a press on a title or message that is cut shows it in full (3.18)
      var t = e.target; if (!t || !t.closest || !mq('(pointer:coarse)')) return; if (t.closest('.main button,.main a,.main input,.main select,.main textarea,.main label,.main canvas,.main svg,.wtsl-stage')) return;      // a picture wider than its box is no cut text
      for (var n = 0; t && n < 3 && t.closest('.main'); n++, t = t.parentElement) if (t.classList.contains('is-short') || (line(t) && t.scrollWidth > t.clientWidth + 1 && t.clientWidth && /hidden|clip/.test(cs(t).overflowX) && !t.querySelector('svg,canvas,table,input,select,button'))) {      /* a line of text that is cut, never a box with a drawing, a table or controls in it */ var tip = t.closest('[title]'); NOTE({ id: 'wtsFull', text: tip && tip.title || t.textContent.trim() }); return; }
    });
    D.addEventListener('focusin', function (e) {
      var t = e.target; if (!t || !t.closest) return; track(e, false);
      if (t.closest('.wts-pane-off') && !('inert' in G.HTMLElement.prototype)) PANES.reveal(t);      // a system without `inert`: the pane of the focused control opens
      var li = t.closest('.wts-tabs,.hub-tabs'); if (li && li.__slide && !t.classList.contains('wts-tabs-n')) inList(li, t);
      var sh = D.querySelector('.is-sheet'); if (sh && sh.getClientRects().length && t.closest('#pgBody')) place(t);      // the browser does not always bring a focused control above the sheet
    });
    D.addEventListener('focusout', function (e) {
      if (mq('(pointer:coarse)')) setTimeout(LAYOUT, 0);      // the screen keyboard goes
      var t = e.target, st = t && t.closest && t.closest('.wts-status'); if (st) st.scrollTop = 0;      // a reading out of sight that the Tab key had brought up: the line shows its first readings again
      if (ASKED && ASKED.b === t && e.relatedTarget) UNASK();
    });
    D.addEventListener('change', function (e) { track(e, true); if (person(e)) HEADER.touch(); }, true);
    D.addEventListener('input', function (e) { if (LASTF && LASTF.el === e.target) LASTF.typed = true; if (person(e)) HEADER.touch(); }, true);
    var again = function () { if (D.querySelector('.wts-msg.wts-layer') && G.requestAnimationFrame) G.requestAnimationFrame(function () { var m = D.querySelector('.wts-msg.wts-layer'); if (m) { FLOAT(m); if (m.__undo) ASIDE(m); } }); };      // a press or a key may have opened or closed the results of a narrow page or the help
    D.addEventListener('click', function (e) { if (person(e)) HEADER.touch(); again(); }, true);
    D.addEventListener('keyup', again, true); D.addEventListener('scroll', again, { capture: true, passive: true });
    D.addEventListener('h2oil:pagechange', function () { TIDY(true); SIDE._page(); if (real(MAIN())) HEADER.hint(); });
    D.addEventListener('wts:unit-system-changed', function () { FOLDS.forEach(function (f) { if (here(f.el)) f.sum(); }); });
    D.addEventListener('wts:ls-write', function (e) { HEADER.wrote(e.detail && e.detail.key); });
    D.addEventListener('wts:ls-lost', function (e) { HEADER.lost(e.detail && e.detail.key); });
    D.addEventListener('wts:sync-status', function (e) { HEADER.cloud(e.detail); });
    D.addEventListener('wts:account-changed', function (e) { HEADER.signed(e.detail && e.detail.status); });
    // a text that is cut shows itself in full as its tooltip, when it has none; so does a list whose chosen text does not fit (the open list shows it in full)
    D.addEventListener('pointerover', function (e) {
      var s = e.target; if (s && s.nodeType === 1 && s.tagName !== 'SELECT' && s.closest('.main') && [].some.call(s.childNodes, function (n) { return n.nodeType === 3 && n.nodeValue.trim(); })) {
        var cut = s.clientWidth > 3 && s.scrollWidth > s.clientWidth + 1 && /hidden|clip/.test(cs(s).overflowX), full = s.textContent.replace(/\s+/g, ' ').trim();
        if (s.__cut && s.title === s.__cut) { if (!cut) { s.removeAttribute('title'); s.__cut = null; } else if (s.__cut !== full) s.title = s.__cut = full; } else if (cut && !s.closest('[title]')) s.title = s.__cut = full;
        return;
      }
      if (!s || s.tagName !== 'SELECT' || !s.closest('#pgBody') || (s.title && s.title !== s.__cut)) return; var o = s.options[s.selectedIndex], t = o ? o.text.trim() : '', c; if (s.title && s.__cut === t) return;
      try { c = mk('canvas').getContext('2d'); c.font = G.getComputedStyle(s).font; t = c.measureText(t).width > s.clientWidth - 30 ? t : ''; } catch (x) { t = ''; }
      if (t) s.title = s.__cut = t; else if (s.__cut) { s.removeAttribute('title'); s.__cut = null; }
    });
    // a menu a page makes as a fold hangs under the right end of its button: where the tools stand at the left edge of the page it is moved back into sight
    D.addEventListener('toggle', function (e) {
      var d = e.target; if (!d || d.localName !== 'details' || !d.hasAttribute('open') || !d.closest('#pgBody')) return; var p = [].filter.call(d.children, function (c) { return c.localName !== 'summary' && cs(c).position === 'absolute'; })[0]; if (!p) return;
      p.style.left = p.style.right = ''; var g = $('pgBody').getBoundingClientRect(), q = p.getBoundingClientRect(), o = (p.offsetParent || d).getBoundingClientRect(), x = q.left < g.left + 4 ? g.left + 8 : q.right > g.right - 4 ? Math.max(g.left + 8, g.right - 8 - q.width) : null;
      if (x !== null) { p.style.right = 'auto'; p.style.left = Math.round(x - o.left) + 'px'; }
    }, true);
    D.addEventListener('wts:projectfile', function (e) { HEADER.file(e.detail); });
    if (G.addEventListener) G.addEventListener('resize', function () { SIDE._turn(); LAYOUT(); });
  }
  function person(e) { return !!(e.isTrusted || (e.detail && e.detail.user)) && !!(e.target && e.target.closest && !e.target.closest('[data-rp-nosnap],#sidebar')); }
  function start() { MARKS(); HEADER._init(); SIDE._init(); cloudSays(); var m = MAIN(); if (m && m.nodeType === 1 && G.ResizeObserver) new G.ResizeObserver(LAYOUT).observe(m); LAYOUT(); }

  G.WTS_panes = PANES; G.WTS_sidebar = SIDE; G.WTS_header = HEADER; G.WTS_takeFrom = TAKEFROM;
  G.WTS_ui = { strip: STRIP, asSet: asSet, committed: committed, settle: settle, refuse: REFUSE, answers: ANSWERS, stale: STALE, staleWhy: staleWhy, menu: MENU, rows: ROWS, closeMenus: closeMenus, more: moreRows, seg: SEG, bar: BAR, text: TEXT, fold: FOLD, room: room, refit: REFIT, layout: LAYOUT, note: NOTE, done: DONE, ask: ASK, clear: CLEAR, say: SAY, take: TAKE, slide: slide, num: num, markOnPress: MARKPRESS,
    count: function () { return { lists: SETS.length, strips: STRIPS.length, folds: FOLDS.length, menus: MENUS.length }; } };      // for the tests: nothing may grow while the app stays open
  if (HAS) start();
})();

// ─── END 29-ui-kit ─────────────────────────────────────────────


// ═══════════════════════════════════════════════════════════════════════
// ─── BEGIN 28-help-tooltips ───────────────────────────────────────────
// ═══════════════════════════════════════════════════════════════════════
// ════════════════════════════════════════════════════════════════════
// WTS — Layer 28 — Help Tooltips (in-line input guidance)
//
// PURPOSE
//   Adds a small "ⓘ" hover hint after every tagged input field in the
//   suite. On hover (or focus / click) a dark-themed tooltip shows a
//   one-line description, typical range, units and (optionally) a
//   reference. The system is data-driven: features add entries through
//   `WTS_helpTooltips.define(id, meta)` and the manager handles DOM
//   injection, positioning, lifecycle and event listeners.
//
// PUBLIC API (all on window.*)
//   window.WTS_helpTooltips = {
//       define(inputId, { description, typicalRange, units, references? }),
//       defineMany(manifestObject),
//       refresh(),       // re-scan DOM and inject ⓘ icons for tagged inputs
//       show(inputId),   // programmatic show
//       hide(),
//       list()           // returns array of registered ids (for QA)
//   }
//
//   window.WTS_renderHelpTooltipsManager(container)
//       — optional admin UI listing every registered tooltip
//
// CONVENTIONS
//   • Single outer IIFE, 'use strict'
//   • No external runtime deps — vanilla JS, Math.*
//   • Pure CSS-in-JS, dark theme, literal hex colours
//   • Defensive — never throws when DOM is missing (smoke-test friendly)
//   • Idempotent — calling refresh() multiple times never duplicates icons
// ════════════════════════════════════════════════════════════════════

(function () {
    'use strict';

    var _hasDoc = (typeof document !== 'undefined');
    var _hasWin = (typeof window !== 'undefined');
    var G       = _hasWin ? window : (typeof globalThis !== 'undefined' ? globalThis : {});

    // ───────────────────────────────────────────────────────────────
    // Tiny env helpers
    // ───────────────────────────────────────────────────────────────
    function _log() {
        if (typeof console !== 'undefined' && console.log) {
            try { console.log.apply(console, arguments); } catch (e) {}
        }
    }
    function _warn() {
        if (typeof console !== 'undefined' && console.warn) {
            try { console.warn.apply(console, arguments); } catch (e) {}
        }
    }
    function _err() {
        if (typeof console !== 'undefined' && console.error) {
            try { console.error.apply(console, arguments); } catch (e) {}
        }
    }
    function _esc(s) {
        return String(s == null ? '' : s)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }
    function _$(id) {
        if (!_hasDoc) return null;
        return document.getElementById(id);
    }

    // ───────────────────────────────────────────────────────────────
    // Registry — tooltip metadata, keyed by input id
    //   id → { description, typicalRange, units, references }
    // ───────────────────────────────────────────────────────────────
    var REGISTRY = {};

    function define(inputId, meta) {
        if (!inputId || typeof inputId !== 'string') return false;
        meta = meta || {};
        REGISTRY[inputId] = {
            title:        String(meta.title || ''),
            description:  String(meta.description || ''),
            typicalRange: String(meta.typicalRange || ''),
            units:        String(meta.units || ''),
            references:   Array.isArray(meta.references) ? meta.references.slice() : []
        };
        return true;
    }

    // Plain-language heading for a tooltip: the entry's title, else the id
    // turned into words ("prism_well_pi" → "Well pi").
    function _titleFor(id) {
        var m = REGISTRY[id];
        if (m && m.title) return m.title;
        var s = String(id || '').replace(/^(PRiSM|prism|wts)_+/i, '').replace(/^(help|well|sl|match|reg)_+/i, '')
            .replace(/_/g, ' ').replace(/([a-z])([A-Z])/g, '$1 $2').trim();
        return s ? s.charAt(0).toUpperCase() + s.slice(1) : 'Help';
    }

    function defineMany(manifest) {
        if (!manifest || typeof manifest !== 'object') return 0;
        var count = 0;
        for (var k in manifest) {
            if (Object.prototype.hasOwnProperty.call(manifest, k)) {
                if (define(k, manifest[k])) count++;
            }
        }
        return count;
    }

    function list() {
        var out = [];
        for (var k in REGISTRY) {
            if (Object.prototype.hasOwnProperty.call(REGISTRY, k)) out.push(k);
        }
        return out;
    }

    // ───────────────────────────────────────────────────────────────
    // Manifest — ~60 textbook-validated entries for common WTS inputs
    //
    // Each entry references the input id used by the calculators in
    // 23-27 (ESD, hydrate, liquid-line, pipe-life) plus generic ids
    // commonly seen in WTS legacy code. References follow API / GPSA
    // textbook citations where possible.
    // ───────────────────────────────────────────────────────────────
    var MANIFEST = {

        // ─── Fluid properties ───────────────────────────────────────
        'gasSG': {
            description: 'Specific gravity of produced gas relative to air at standard conditions. ' +
                         'Sweet gas typically 0.60-0.70; richer condensate gas can reach 0.85+.',
            typicalRange: '0.55 – 0.85 (0.65 typical sweet gas)',
            units: 'dimensionless (air = 1)',
            references: ['GPSA Section 23']
        },
        'oilAPI': {
            description: 'API gravity of stock-tank oil. < 20 = heavy; 20-30 = medium; ' +
                         '30-40 = light; > 40 = condensate-range. Affects density and PVT correlations.',
            typicalRange: '15 – 60 °API',
            units: '°API',
            references: ['API MPMS Ch. 11']
        },
        'oilSG': {
            description: 'Stock-tank oil specific gravity at 60 °F. Tied to API via ' +
                         'γo = 141.5 / (131.5 + °API). Use either API or SG — not both.',
            typicalRange: '0.74 – 0.97',
            units: 'dimensionless (water = 1)',
            references: ['API MPMS Ch. 11']
        },
        'waterSG': {
            description: 'Produced water specific gravity. 1.00 = fresh; 1.07-1.10 = ' +
                         'high-salinity brine typical of NS / GoM completions.',
            typicalRange: '1.00 – 1.15',
            units: 'dimensionless'
        },
        'oilGOR': {
            description: 'Producing gas-oil ratio at separator conditions. ' +
                         'Black oil 200-1500; volatile oil 1500-3500; gas condensate 3500+.',
            typicalRange: '200 – 100,000 scf/STB',
            units: 'scf/STB'
        },
        'CO2': {
            description: 'Mole fraction of CO2 in produced gas. > 2 % triggers CRA material ' +
                         'review. > 10 % materially affects compressibility (use DAK Z-correlation).',
            typicalRange: '0 – 30 mol %',
            units: 'mol %',
            references: ['NACE MR0175']
        },
        'H2S': {
            description: 'Mole fraction of H2S in produced gas. ANY measurable H2S triggers ' +
                         'sour-service material selection. Hard-cap PPE thresholds vary by jurisdiction.',
            typicalRange: '0 – 50,000 ppm (= 5 mol %)',
            units: 'mol % or ppm',
            references: ['NACE MR0175', 'API RP 49']
        },
        'N2': {
            description: 'Mole fraction of nitrogen in produced gas. Inert; reduces heating value ' +
                         'but otherwise benign. > 5 % bumps Z-factor noticeably.',
            typicalRange: '0 – 15 mol %',
            units: 'mol %'
        },

        // ─── Pressures ──────────────────────────────────────────────
        'wellheadPressure': {
            description: 'Flowing wellhead pressure (FWHP). Test cap is the operator MAWP ' +
                         '(5,000 / 10,000 / 15,000 psig classes). Static SITHP > FWHP always.',
            typicalRange: '500 – 15,000 psig',
            units: 'psig'
        },
        'separatorPressure': {
            description: 'Operating pressure of the test separator. Choose to match downstream ' +
                         'flare arrival pressure or sales-line constraint. Affects Bo and GOR split.',
            typicalRange: '50 – 1,200 psig (typical 250-500)',
            units: 'psig'
        },
        'mawp': {
            description: 'Maximum allowable working pressure of the section. Code-rated cold ' +
                         'rating (ANSI 600 = 1,440 psig; 900 = 2,220 psig; 1500 = 3,705 psig; 2500 = 6,170 psig).',
            typicalRange: '285 – 15,000 psig',
            units: 'psig',
            references: ['ASME B16.5']
        },
        'rdSetting': {
            description: 'Rupture-disc or PSV setpoint. Standard practice: RD ≤ 110 % MAWP. ' +
                         'Hi-pilot fires below this to give ESD time to act before the RD blows.',
            typicalRange: 'MAWP × 1.10',
            units: 'psig',
            references: ['API 520 Pt. I']
        },
        'hiPilotSetting': {
            description: 'High-pressure ESD pilot setpoint. Must close all SSVs and stop ' +
                         'gas accumulation before the section pressure reaches the rupture disc.',
            typicalRange: 'MAWP × (0.90 – 0.95)',
            units: 'psig',
            references: ['API 14C']
        },
        'loPilotSetting': {
            description: 'Low-pressure ESD pilot setpoint. Catches leaks / line breaks: set a false-trip ' +
                         'margin below the lowest flowing pressure, high enough that the target leak ' +
                         'takes the section through it within the required detection time.',
            typicalRange: 'P_flow − margin (≥ 5 psi)',
            units: 'psig',
            references: ['API 14C']
        },
        'designPressure': {
            description: 'Design pressure used to size pipework wall. Usually MAWP plus a small ' +
                         'margin (5-10 %). Drives the Barlow wall-thickness calculation.',
            typicalRange: '285 – 15,000 psig',
            units: 'psig'
        },

        // ─── Temperatures ───────────────────────────────────────────
        'wellheadTemp': {
            description: 'Flowing wellhead temperature. Set by reservoir geothermal gradient ' +
                         '(~1.5 °F per 100 ft TVD onshore) less J-T cooling at restriction.',
            typicalRange: '60 – 350 °F',
            units: '°F'
        },
        'sectionGasTemp': {
            description: 'Average gas temperature inside the protected section during ESD. Use ' +
                         'flowing temp post-choke (often 50-100 °F below wellhead).',
            typicalRange: '40 – 250 °F',
            units: '°F'
        },
        'reservoirTemp': {
            description: 'Reservoir static temperature. Onshore gradient ~1.5 °F per 100 ft TVD ' +
                         '(mean surface 60 °F). Offshore use mudline temp + geothermal.',
            typicalRange: '80 – 400 °F',
            units: '°F'
        },
        'ambientTemp': {
            description: 'Ambient air / sea-water temperature surrounding the test pipework. ' +
                         'Drives the surface heat-loss boundary for hydrate temperature checks.',
            typicalRange: '32 – 100 °F (sea: 35-85)',
            units: '°F'
        },
        'designTemp': {
            description: 'Design temperature used for pipework selection. Pair the minimum value ' +
                         'with Charpy / A333-Gr6 requirements; the maximum with rating de-rate tables.',
            typicalRange: '-50 °F to +250 °F',
            units: '°F',
            references: ['ASME B31.3']
        },

        // ─── Flow rates ────────────────────────────────────────────
        'gasFlowRate': {
            description: 'Sustained gas production rate at test separator conditions. ' +
                         'Standard sets the duty for flare, separator, sand and erosion calcs.',
            typicalRange: '1 – 200 MMscf/d',
            units: 'MMscf/d'
        },
        'gasBackflowRate': {
            description: 'Worst-case backflow / breakthrough rate used in ESD sizing. ' +
                         'Often equals the test rate; can be higher when upstream MAWP > section MAWP.',
            typicalRange: '1 – 200 MMscf/d',
            units: 'MMscf/d'
        },
        'oilRate': {
            description: 'Oil rate at stock-tank conditions. Together with gas rate sets ' +
                         'producing GOR. Drives liquid handling and mixture velocity.',
            typicalRange: '50 – 30,000 STB/d',
            units: 'STB/d'
        },
        'waterRate': {
            description: 'Produced water rate. Drives water-cut, hydrate risk and corrosion. ' +
                         '> 30 % BSW triggers free-water knock-out review.',
            typicalRange: '0 – 30,000 bbl/d',
            units: 'bbl/d'
        },

        // ─── Choke / flow elements ─────────────────────────────────
        'chokeBeanSize': {
            description: 'Choke bean opening expressed in 64ths of an inch. < 8/64 = ' +
                         'test-orifice range (only at low rates); > 64/64 = fully open / no choke.',
            typicalRange: '8 – 128 (in 64ths)',
            units: '/64 inch'
        },
        'chokeDischargeCoeff': {
            description: 'Cd for the choke insert. Standard positive choke ~0.85; V-port / ' +
                         'needle-and-seat 0.60-0.70; multi-stage cage 0.75-0.85.',
            typicalRange: '0.60 – 0.95 (0.85 default)',
            units: 'dimensionless',
            references: ['ISA RP75']
        },
        'lcvSize': {
            description: 'Level-control valve trim size. Sized for slug + steady oil rate at ' +
                         'separator dP. Undersize causes blowby; oversize causes hunting.',
            typicalRange: '0.5 – 4 inch',
            units: 'inch'
        },
        'roSize': {
            description: 'Restriction-orifice (RO) bore diameter on the downstream liquid line. ' +
                         'Sized to limit blowby velocity below 60 ft/s.',
            typicalRange: '2/64 – 32/64 inch',
            units: '/64 inch'
        },

        // ─── Wellbore / reservoir parameters ───────────────────────
        'skin': {
            description: 'Mechanical skin factor (van Everdingen). Negative = stimulated (acid ' +
                         'or frac); 0 = ideal; positive = damage / partial penetration.',
            typicalRange: '-5 to +30',
            units: 'dimensionless',
            references: ['SPE Tex. Vol. 1']
        },
        'wellboreStorage': {
            title: 'Wellbore storage',
            description: 'Volume the wellbore stores or releases per psi, which delays the reservoir response ' +
                         'at early time. PRiSM reports C in bbl/psi and the dimensionless CD = 0.8936·C/(φ·ct·h·rw²). ' +
                         'Shut-in at surface gives large storage; a downhole shut-in valve gives small storage.',
            typicalRange: 'C 1e-4 – 0.1 bbl/psi (CD 1 – 100,000)',
            units: 'bbl/psi (C) · dimensionless (CD)',
            references: ['Bourdet, 2002 Ch. 2']
        },
        'permeability': {
            description: 'Effective permeability to the flowing phase. Tight gas < 0.1 mD; ' +
                         'conventional 1-1000 mD; very high-perm carbonate > 1,000 mD.',
            typicalRange: '0.001 – 10,000 mD',
            units: 'millidarcy'
        },
        'porosity': {
            description: 'Total porosity. Tight 5-8 %; conventional sandstone 15-25 %; ' +
                         'high-porosity chalk / carbonate 25-35 %.',
            typicalRange: '0.05 – 0.40',
            units: 'fraction'
        },
        'reservoirThickness': {
            description: 'Net pay thickness used in kh and OOIP/OGIP calculations. ' +
                         'Use net rather than gross (cut-off-based).',
            typicalRange: '5 – 500 ft',
            units: 'ft'
        },
        'reservoirPressure': {
            description: 'Initial or current reservoir pressure (static). Drives drive index ' +
                         'and the IPR / VLP curves.',
            typicalRange: '500 – 15,000 psia',
            units: 'psia'
        },
        'wellboreRadius': {
            description: 'Wellbore radius at the producing interval. Open-hole = bit radius; ' +
                         'cased-hole-perforated use casing ID/2.',
            typicalRange: '0.25 – 0.75 ft (typical 0.354 for 8.5")',
            units: 'ft'
        },
        'compressibility': {
            description: 'Total system compressibility ct = co·So + cw·Sw + cg·Sg + cf. ' +
                         'Gas wells dominated by cg (~1/p); oil wells by co (~10⁻⁵ psi⁻¹).',
            typicalRange: '1e-6 to 1e-3 1/psi',
            units: '1/psi'
        },
        'viscosity': {
            description: 'Flowing-phase viscosity at reservoir conditions. Use Beggs-Robinson ' +
                         'for dead oil + saturation correction for live oil.',
            typicalRange: 'Gas 0.01-0.04 cp; oil 0.3-100 cp',
            units: 'cp',
            references: ['Beggs & Robinson 1975']
        },
        'formationVolumeFactor': {
            title: 'Formation volume factor',
            description: 'Reservoir volume per surface volume. Oil Bo: 1.05–2.5 RB/STB. Gas Bg: about ' +
                         '0.4–5 RB/Mscf (0.75 RB/Mscf at 4,000 psia and 180 °F). Use Standing or DAK correlations ' +
                         'at reservoir pressure and temperature.',
            typicalRange: 'Bo 1.05 – 2.5 RB/STB · Bg 0.4 – 5 RB/Mscf',
            units: 'RB/STB (oil) or RB/Mscf (gas)',
            references: ['Standing 1947', 'GPSA']
        },

        // ─── ESD timing ────────────────────────────────────────────
        'esdResponseTime': {
            description: 'Time from ESD demand to last SSV fully closed. Onshore standard ' +
                         '5 s; offshore 10 s; deepwater subsea up to 30 s.',
            typicalRange: '5 – 30 s',
            units: 's',
            references: ['API 14C', 'NORSOK S-001']
        },
        'sectionVolume': {
            description: 'Internal volume of the protected section. Sum of pipe + vessel + ' +
                         'manifold contributions. Drives the gas inventory build-up rate.',
            typicalRange: '5 – 500 ft³',
            units: 'ft³'
        },

        // ─── Sand & erosion ────────────────────────────────────────
        'sandProduction': {
            description: 'Produced sand concentration. Frac-pack & gravel-pack typically < 1; ' +
                         'cased-and-perforated 1-10; open-hole / under-completed up to 100+.',
            typicalRange: '0.01 – 100 lb/MMscf',
            units: 'lb/MMscf',
            references: ['SPE 30435']
        },
        'salamaConstant': {
            description: 'Constant "c" of the legacy calibrated erosion fit (v1.8 default; used only when ' +
                         'the Legacy model is selected). The default model is DNV-RP-O501 (pipe bend).',
            typicalRange: '200 – 600 (300 = v1.8 default)',
            units: 'dimensionless',
            references: ['DNVGL-RP-O501 (2015)']
        },
        'mixtureVelocity': {
            description: 'Multiphase mixture velocity. API RP 14E erosion velocity Ve = C / √ρm ' +
                         'with C = 100 for continuous service.',
            typicalRange: '< 60 ft/s desired',
            units: 'ft/s',
            references: ['API RP 14E']
        },

        // ─── Hydrate management ────────────────────────────────────
        'hydrateInhibitor': {
            description: 'Choice of thermodynamic inhibitor: MeOH (volatile, low cost, lost to gas), ' +
                         'MEG (recoverable, viscous at low T), DEG (high-temp service).',
            typicalRange: 'MeOH / MEG / DEG',
            units: '',
            references: ['Hammerschmidt 1934']
        },
        'inhibitorPurity': {
            description: 'Mass fraction of inhibitor in injected stream (vs. water). ' +
                         'MeOH usually 95-100 %; MEG usually 80-90 %.',
            typicalRange: '0.80 – 1.00',
            units: 'mass fraction'
        },
        'hydrateSubcooling': {
            description: 'Margin below hydrate equilibrium temperature. < 3 °F = high risk; ' +
                         '3-7 °F = monitor; > 7 °F = inhibited / safe.',
            typicalRange: '0 – 15 °F',
            units: '°F'
        },

        // ─── Tubular / pipework geometry ───────────────────────────
        'pipeNPS': {
            description: 'Nominal pipe size. Common test pipework: 2", 3", 4" for flowlines, ' +
                         '6"-8" for separators / manifolds.',
            typicalRange: '2 – 12 inch',
            units: 'inch (NPS)',
            references: ['ANSI B36.10']
        },
        'pipeSchedule': {
            description: 'Pipe wall schedule. SCH 80 = 1,500-class flowline; SCH 160 = 5K hot-tap; ' +
                         'XXS (double extra strong) = 10K-15K choke manifold. "Sch 180" is not an ASME B36.10M schedule (loads as XXS).',
            typicalRange: '40 / 80 / 160 / XXS',
            units: '',
            references: ['ASME B36.10M']
        },
        'measuredWT': {
            description: 'Latest UT-measured wall thickness. Compare to mill-tolerance minimum ' +
                         '(0.875 × nominal) and to failure WT for remaining-life calc.',
            typicalRange: '0.10 – 1.5 inch',
            units: 'inch',
            references: ['API RP 574']
        },
        'minSpecWT': {
            description: 'Minimum spec wall thickness — usually 0.875 × nominal (mill tolerance). ' +
                         'Used as the alarm threshold for in-service inspection.',
            typicalRange: '0.10 – 1.3 inch',
            units: 'inch'
        },
        'failureWT': {
            description: 'Wall thickness at which the section is condemned. Often the ' +
                         'Barlow-calculated wall at operating P + a safety margin (0.024" floor).',
            typicalRange: '0.020 – 0.10 inch',
            units: 'inch',
            references: ['API 579-1']
        },
        'pipeLength': {
            description: 'Straight-pipe length of the segment. Affects only volume-based ' +
                         'calcs (ESD section inventory). Erosion is a local-velocity calc.',
            typicalRange: '5 – 500 ft',
            units: 'ft'
        },

        // ─── PRiSM-specific (legacy ids kept; the live inputs use prism_* ids below) ───
        'PRiSM_kh': {
            title: 'Permeability-thickness kh',
            description: 'How easily the whole pay interval lets fluid flow. From the semilog slope m: ' +
                         'kh = 162.6·q·B·μ/m (oil). Gas with pseudo-pressure: kh = 1637·q·T/m.',
            typicalRange: '1 – 100,000 md·ft',
            units: 'md·ft'
        },
        'PRiSM_pInitial': {
            title: 'Initial reservoir pressure',
            description: 'Reservoir pressure before the test disturbed it. In a drawdown the pressure drop ' +
                         'is measured from this value, so skin depends on it directly. In a build-up the ' +
                         'straight line extrapolates to p*, which equals pi when no boundary has been felt.',
            typicalRange: '500 – 15,000 psia',
            units: 'psia'
        },
        'PRiSM_skin': {
            title: 'Skin',
            description: 'Extra pressure drop near the wellbore, in dimensionless form. Negative means ' +
                         'stimulated (acidised or fractured); positive means damage or restricted entry.',
            typicalRange: '-5 to +30',
            units: 'dimensionless'
        },
        'PRiSM_xf': {
            title: 'Fracture half-length',
            description: 'Length of one wing of a hydraulic fracture. Seen as a half-slope derivative ' +
                         '(linear flow) before radial flow.',
            typicalRange: '20 – 800 ft',
            units: 'ft'
        },
        'PRiSM_FcD': {
            title: 'Fracture conductivity (dimensionless)',
            description: 'How easily the fracture carries flow compared with the rock: FcD = kf·w/(k·xf). ' +
                         'Below about 10 the fracture itself restricts flow; above 30 it behaves as infinite.',
            typicalRange: '0.5 – 1000',
            units: 'dimensionless',
            references: ['Cinco-Ley & Samaniego 1981']
        },

        // ─── Misc utilities ────────────────────────────────────────
        'unitsSystem': {
            description: 'Imperial = psi, °F, ft, bbl, STB, scf. Metric = kPa, °C, m, m³, Sm³. ' +
                         'Toggle applies to inputs AND result formatting.',
            typicalRange: 'imperial / metric',
            units: ''
        },
        'clientName': {
            description: 'Operator / client name printed on report headers. Free text.',
            typicalRange: '',
            units: ''
        },
        'wellName': {
            description: 'Well identifier (API#, UWI, friendly name) for report headers.',
            typicalRange: '',
            units: ''
        },
        'fieldName': {
            description: 'Field / asset / block name. Appears on Quick Report header.',
            typicalRange: '',
            units: ''
        }
    };

    // Auto-register manifest at module load.
    defineMany(MANIFEST);

    // ───────────────────────────────────────────────────────────────
    // PRiSM manifest — ids used by the live PRiSM inputs:
    //   prism_well_*   Well & Test card (16-pvt.js)
    //   prism_sl_*     straight-line (semilog) panel (34-semilog-skin.js)
    //   prism_match_*  type-curve match readouts (Tab 5)
    //   prism_reg_* / prism_regress_*  regression controls (Tab 6)
    //   prism_help_*   result quantities, bound through data-wts-help="…"
    //                  or the TEXT_BINDINGS below (report, results tables)
    // Plain language first; the formula, when useful, comes last.
    // ───────────────────────────────────────────────────────────────
    function _entry(title, description, typicalRange, units) {
        return { title: title, description: description, typicalRange: typicalRange || '', units: units || '' };
    }
    var H_PI = _entry('Initial reservoir pressure',
        'Reservoir pressure before this test disturbed it. In a drawdown the pressure drop is measured from this ' +
        'value, so skin depends on it directly. If it is left blank the first data point is used instead and ' +
        'skin will be wrong.', '500 – 15,000 psia', 'psia');
    var H_K = _entry('Permeability',
        'How easily the rock lets fluid flow. It comes from the flat part of the derivative (radial flow) or ' +
        'from the semilog slope: k = kh / h.', '0.01 – 5,000 md', 'md');
    var H_KH = _entry('Permeability-thickness',
        'Permeability times net pay: the flow capacity of the whole interval. kh = 162.6·q·B·μ/m from the ' +
        'semilog slope m, or 70.6·q·B·μ/Δp′ from the derivative plateau.', '1 – 100,000 md·ft', 'md·ft');
    var H_S = _entry('Skin',
        'Extra pressure drop close to the well, as a number. Negative means the well is stimulated (acid or ' +
        'fracture); zero means undamaged; positive means damage, restricted entry or partial penetration.',
        '-5 to +30', 'dimensionless');
    var H_C = _entry('Wellbore storage',
        'Volume the wellbore stores or gives back per psi. It hides the reservoir at early time (the unit-slope ' +
        'part of the log-log plot). C = q·B·Δt/(24·Δp) on the unit slope.', '1e-4 – 0.1', 'bbl/psi');
    var H_CD = _entry('Dimensionless storage',
        'Wellbore storage in dimensionless form: CD = 0.8936·C/(φ·ct·h·rw²).', '1 – 100,000', 'dimensionless');
    var H_RINV = _entry('Radius of investigation',
        'How far into the reservoir the pressure disturbance has travelled by the end of the data: ' +
        'rinv = √(k·t/(948·φ·μ·ct)). Features further away than this cannot be seen in the test.', '', 'ft');
    var H_DPS = _entry('Pressure drop due to skin',
        'Part of the drawdown that is lost near the wellbore because of skin: ΔpS = 141.2·q·B·μ·S/kh ' +
        '(= 0.869·m·S). Removing the skin would recover this pressure.', '', 'psi');
    var H_FE = _entry('Flow efficiency',
        'Share of the drawdown that does useful work in the reservoir: FE = (p̄ − pwf − ΔpS)/(p̄ − pwf). ' +
        '1 = undamaged; 0.76 means the well produces 76 % of its undamaged rate at the same drawdown.',
        '0.2 – 1.5', 'fraction');
    var H_DR = _entry('Damage ratio', 'The inverse of flow efficiency (DR = 1/FE). Above 1 the well is damaged.',
        '0.7 – 5', 'dimensionless');
    var H_J = _entry('Productivity index', 'Rate per psi of drawdown at the time of the test: J = q/(p̄ − pwf).',
        '', 'STB/d/psi (oil) · Mscf/d/psi (gas)');
    var H_JI = _entry('Productivity index without skin',
        'Rate per psi the well would give if the skin were removed: J_ideal = q/(p̄ − pwf − ΔpS).',
        '', 'STB/d/psi (oil) · Mscf/d/psi (gas)');
    var H_RWA = _entry('Effective wellbore radius',
        'Radius of an undamaged well that would behave like this one: rw′ = rw·e^(−S). Larger than rw for a ' +
        'stimulated well, smaller for a damaged one.', '', 'ft');
    var H_M = _entry('Semilog slope',
        'Pressure change per log cycle of time on the straight line through the radial-flow data. ' +
        'A steeper line means lower kh: kh = 162.6·q·B·μ/m.', '', 'psi/cycle');
    var H_P1 = _entry('Pressure at 1 hour on the line',
        'Pressure read from the straight line (extended if needed) at 1 hour. Skin is calculated from it, ' +
        'not from the measured pressure at 1 hour.', '', 'psia');
    var H_PSTAR = _entry('Extrapolated pressure p*',
        'Pressure the build-up straight line reaches at infinite shut-in time. With no boundary felt it equals ' +
        'the initial reservoir pressure; later in the life of a field it is used to estimate average pressure.',
        '', 'psia');
    var H_XF = _entry('Fracture half-length',
        'Length of one wing of a hydraulic fracture, seen as a half-slope derivative before radial flow.',
        '20 – 800 ft', 'ft');
    var H_LH = _entry('Horizontal length', 'Producing length of a horizontal well.', '500 – 10,000 ft', 'ft');
    var H_PM = _entry('Pressure match (log PM)',
        'Vertical position of the model type curve on the log-log plot. It sets kh: kh = 141.2·q·B·μ·PM.',
        '', 'log10(1/psi)');
    var H_TM = _entry('Time match (log TM)',
        'Horizontal position of the model type curve on the log-log plot. With kh known it sets storage ' +
        'and skin.', '', 'log10(1/h)');
    var H_R2 = _entry('R²', 'Share of the variation in the data that the model explains. 1 is a perfect fit; ' +
        'a good pressure match is usually above 0.999.', '0 – 1', '');
    var H_RMSE = _entry('RMSE', 'Typical size of the misfit between the data and the model, in the data units ' +
        '(psi for pressure). Compare it with the gauge resolution.', '', 'psi');
    var H_AIC = _entry('AIC', 'Fit score that rewards a close fit and penalises extra parameters. Lower is ' +
        'better; only differences between models matter.', '', '');
    var H_DAIC = _entry('ΔAIC', 'Difference in AIC from the best model. Below 2 the data cannot tell the models ' +
        'apart; above 10 the best model is strongly preferred.', '', '');

    var PRISM_MANIFEST = {
        // Well & Test card (16-pvt.js)
        'prism_well_testType': _entry('Test type',
            'What the well was doing while the gauge recorded: flowing (drawdown), shut in after flowing (build-up), ' +
            'injecting, or shut in after injecting (falloff). Auto-detect reads it from the rate column.',
            'Auto-detect / Drawdown / Build-up / Injection / Fall-off', ''),
        'prism_well_pi': H_PI,
        'prism_well_tp': _entry('Producing time before shut-in',
            'How long the well flowed before it was shut in, as an equivalent constant-rate time (cumulative ' +
            'volume ÷ last rate). Needed for Horner and superposition plots of a build-up. Leave blank to work ' +
            'it out from the rate history.', '', 'h'),
        'prism_well_tShut': _entry('Shut-in time',
            'Clock time, in hours from the start of the data, when the well was closed. Leave blank to detect it ' +
            'from the rate column.', '', 'h'),
        'prism_well_pwf0': _entry('Flowing pressure at shut-in',
            'Bottom-hole pressure at the moment the well was closed. In a build-up the pressure rise is measured ' +
            'from this value. Leave blank to read it from the data.', '', 'psia'),
        'prism_well_q': _entry('Rate',
            'Surface rate during the analysed flow period; for a build-up, the rate just before shut-in. ' +
            'Oil and water in STB/d, gas in Mscf/d.', '', 'STB/d or Mscf/d'),
        'prism_well_q_fromdata': _entry('Rate from the data',
            'Tick to use the loaded rate column instead of the number typed in the rate box.', '', ''),
        'prism_well_rw': _entry('Wellbore radius',
            'Radius of the hole or casing at the producing interval: half the bit or casing diameter.',
            '0.25 – 0.5 ft (0.354 ft for an 8½-in hole)', 'ft'),
        'prism_well_h': _entry('Net pay',
            'Thickness of the rock that actually flows into the well. Permeability is kh divided by this value.',
            '5 – 500 ft', 'ft'),
        'prism_well_phi': _entry('Porosity',
            'Fraction of the rock volume that is pore space (0.18 = 18 %). It affects storage, skin and radius ' +
            'of investigation, not permeability.', '0.05 – 0.35', 'fraction'),
        'prism_well_fluidType': _entry('Fluid',
            'Main fluid flowing into the well. Gas switches the analysis to pseudo-pressure and rates to Mscf/d.',
            'Oil / Gas / Water', ''),
        'prism_well_B': _entry('Formation volume factor',
            'Reservoir barrels per surface barrel (oil) or per Mscf (gas). Leave blank to use the PVT estimate.',
            'Oil 1.05 – 2.0 RB/STB · gas 0.4 – 5 RB/Mscf', 'RB/STB or RB/Mscf'),
        'prism_well_mu': _entry('Viscosity',
            'Viscosity of the flowing fluid at reservoir conditions. Leave blank to use the PVT estimate.',
            'Oil 0.3 – 100 cp · gas 0.01 – 0.04 cp', 'cp'),
        'prism_well_ct': _entry('Total compressibility',
            'How much the rock and fluids compress per psi of pressure change. Oil wells are about 1e-5 1/psi; ' +
            'gas wells are close to 1/p. Leave blank to use the PVT estimate.', '1e-6 – 1e-3', '1/psi'),
        'prism_well_pvt_btn': _entry('Estimate from PVT',
            'Opens correlations that estimate B, μ and ct from oil and gas gravity, temperature and pressure.', '', ''),
        'prism_well_accept_all': _entry('Accept all defaults',
            'Confirms every value still marked "default" so the report lists them as checked.', '', ''),

        // Straight-line (semilog) panel (34-semilog-skin.js)
        'prism_sl_method': _entry('Straight-line method',
            'MDH for a drawdown, Horner for a build-up after one rate, superposition for several rates. ' +
            'Auto picks the method from the test type.', '', ''),
        'prism_sl_t0': _entry('Start of the straight-line window',
            'First time (hours) of the stretch where the derivative is flat (radial flow).', '', 'h'),
        'prism_sl_t1': _entry('End of the straight-line window',
            'Last time (hours) of the stretch where the derivative is flat (radial flow).', '', 'h'),
        'prism_sl_auto': _entry('Auto window',
            'Finds the longest flat stretch of the derivative and fits the line there.', '', ''),
        'prism_sl_run': _entry('Analyse straight line',
            'Fits the line in the window and recalculates permeability, skin and the skin results.', '', ''),
        'prism_sl_seed': _entry('Use as start values',
            'Copies k and S from the straight line into the model as the starting point for regression.', '', ''),
        'prism_sl_report': _entry('Store in report', 'Keeps this straight-line result in the report.', '', ''),
        'prism_sl_hp': _entry('Open interval',
            'Length of the perforated (open) interval. Used to split skin into damage and partial-penetration parts.',
            '', 'ft'),
        'prism_sl_kvkh': _entry('Vertical to horizontal permeability',
            'kv/kh ratio. Low values make the partial-penetration and slant skins larger.', '0.01 – 1', 'fraction'),
        'prism_sl_theta': _entry('Well deviation',
            'Angle of the well from vertical. A slanted well has a negative geometric skin.', '0 – 75°', 'deg'),
        'prism_sl_xf': H_XF,
        'prism_sl_dtable': _entry('Skin at several rates',
            'Skin found at each flow rate. A straight line through them separates rate-dependent (turbulent) ' +
            'skin D·q from mechanical skin.', '', ''),

        // Type-curve match readouts (Tab 5) and regression controls (Tab 6)
        'prism_match_logPM': H_PM, 'prism_match_logTM': H_TM,
        'prism_match_kh': H_KH, 'prism_match_k': H_K, 'prism_match_C': H_C, 'prism_match_S': H_S,
        'prism_match_rmse': _entry('Match misfit',
            'Typical misfit between the data and the moved type curve on the log-log plot, in log cycles. ' +
            'Below about 0.01 the curves lie on top of each other.', '', 'log10'),
        'prism_match_apply': _entry('Apply match',
            'Turns the curve position into permeability, storage and skin and makes them the current result.', '', ''),
        'prism_match_auto': _entry('Auto-align',
            'Moves the type curve to sit on the data automatically; the model shape is kept.', '', ''),
        'prism_reg_tmin': _entry('Fit window start', 'Earliest time (hours) used by the regression.', '', 'h'),
        'prism_reg_tmax': _entry('Fit window end', 'Latest time (hours) used by the regression.', '', 'h'),
        'prism_reg_floatPi': _entry('Fit the initial pressure',
            'Let the regression adjust pi as well. Use it when pi is uncertain; it needs data well into radial flow.',
            '', ''),
        'prism_reg_objective': _entry('What to match',
            'Pressure change only, or pressure change and its derivative together on the log-log plot (the ' +
            'derivative carries most of the information about the reservoir).', '', ''),
        'prism_regress_run': _entry('Run regression',
            'Adjusts the free parameters until the model best matches the data, and reports 95 % ranges.', '', ''),
        'prism_regress_auto': _entry('Model race',
            'Fits several candidate models and ranks them by AIC so you can compare them.', '', ''),
        'prism_bourdet_L': _entry('Derivative smoothing',
            'Width (in log cycles of time) used to smooth the pressure derivative. Larger values give a smoother ' +
            'curve but can blur short features. 0.1–0.2 is usual.', '0 – 0.5', ''),
        'prism_timefn': _entry('Time function',
            'How elapsed time is measured for the derivative. Superposition time accounts for earlier rates and ' +
            'is right for build-ups; plain Δt suits a single drawdown.', '', ''),

        // Result quantities (bound by data-wts-help or TEXT_BINDINGS)
        'prism_help_k': H_K, 'prism_help_kh': H_KH, 'prism_help_S': H_S, 'prism_help_C': H_C, 'prism_help_Cd': H_CD,
        'prism_help_pi': H_PI, 'prism_help_rinv': H_RINV, 'prism_help_dpS': H_DPS, 'prism_help_FE': H_FE,
        'prism_help_DR': H_DR, 'prism_help_J': H_J, 'prism_help_Jideal': H_JI, 'prism_help_rwa': H_RWA,
        'prism_help_m': H_M, 'prism_help_p1hr': H_P1, 'prism_help_pstar': H_PSTAR, 'prism_help_xf': H_XF,
        'prism_help_Lh': H_LH, 'prism_help_logPM': H_PM, 'prism_help_logTM': H_TM, 'prism_help_r2': H_R2,
        'prism_help_rmse': H_RMSE, 'prism_help_aic': H_AIC, 'prism_help_dAIC': H_DAIC,
        'prism_report_notes': _entry('Analyst comments', 'Free text printed with the report (kept with the project).', '', '')
    };
    defineMany(PRISM_MANIFEST);

    // Row labels without ids (results tables written by other layers) are
    // matched by their text: [container selector, cell selector, [[regex, id], …]].
    var RESULT_ROWS = [
        [/^semilog slope|^slope m/i, 'prism_help_m'], [/^kh\b|permeability-thickness/i, 'prism_help_kh'],
        [/^permeability k|^k\b/i, 'prism_help_k'], [/^p at 1 h/i, 'prism_help_p1hr'],
        [/^extrapolated pressure/i, 'prism_help_pstar'], [/skin pressure drop|pressure drop due to skin/i, 'prism_help_dpS'],
        [/^flow efficiency/i, 'prism_help_FE'], [/^damage ratio/i, 'prism_help_DR'],
        [/^undamaged j|without skin/i, 'prism_help_Jideal'], [/^productivity index/i, 'prism_help_J'],
        [/effective wellbore radius/i, 'prism_help_rwa'], [/radius of investigation/i, 'prism_help_rinv'],
        [/^storage c|^wellbore storage c/i, 'prism_help_C'], [/dimensionless storage/i, 'prism_help_Cd'],
        [/^skin s\b|^skin\b/i, 'prism_help_S'], [/log pm|pressure match/i, 'prism_help_logPM'],
        [/log tm|time match/i, 'prism_help_logTM'], [/^r²|^r2\b/i, 'prism_help_r2'], [/^rmse/i, 'prism_help_rmse'],
        [/^Δaic|^daic/i, 'prism_help_dAIC'], [/^aic/i, 'prism_help_aic'], [/initial (reservoir )?pressure/i, 'prism_help_pi'],
        [/fracture half-length/i, 'prism_help_xf'], [/horizontal length/i, 'prism_help_Lh']
    ];
    var TEXT_BINDINGS = [
        { sel: '#prism_sl_table td.prism-sl-l', rules: RESULT_ROWS },
        { sel: '#prism_tab_5 .rl', rules: RESULT_ROWS },
        { sel: '#prism_tab_6 .rl', rules: RESULT_ROWS },
        { sel: '#prism_report_root .prism-rpt-kvr > span', rules: RESULT_ROWS }
    ];

    // ───────────────────────────────────────────────────────────────
    // DOM injection — ⓘ icon + tooltip layer
    // ───────────────────────────────────────────────────────────────
    var TOOLTIP_ID    = 'wts-tooltip-layer';
    var ICON_CLASS    = 'wts-help-icon';
    var INJECTED_ATTR = 'data-wts-tooltip';   // marker so we don't double-inject
    var styleInjected = false;

    function _injectStyles() {
        if (styleInjected || !_hasDoc) return;
        var s = document.createElement('style');
        s.setAttribute('data-wts-tooltip-styles', '1');
        s.textContent =
            '.' + ICON_CLASS + '{display:inline-block;margin-left:6px;width:14px;height:14px;' +
            'line-height:14px;text-align:center;border-radius:50%;font-size:11px;font-weight:600;' +
            'font-family:Segoe UI,sans-serif;cursor:help;color:#8b949e;background:transparent;' +
            'border:1px solid #30363d;opacity:.8;transition:color .15s,opacity .15s,background .15s;' +
            'user-select:none;vertical-align:middle}' +
            '.' + ICON_CLASS + ':hover,.' + ICON_CLASS + ':focus{color:#58a6ff;opacity:1;' +
            'border-color:#58a6ff;outline:none}' +
            '#' + TOOLTIP_ID + '{position:fixed;z-index:99999;max-width:min(340px,calc(100vw - 16px));padding:10px 12px;' +
            'background:#0d1117;border:1px solid #30363d;border-radius:6px;color:#c9d1d9;' +
            'font-family:Segoe UI,sans-serif;font-size:12px;line-height:1.45;' +
            'box-shadow:0 6px 24px rgba(0,0,0,.55);pointer-events:auto;opacity:0;' +
            'transition:opacity .12s;display:none}' +
            '#' + TOOLTIP_ID + '.visible{display:block;opacity:1}' +
            '#' + TOOLTIP_ID + ' .wts-tip-title{font-weight:600;color:#58a6ff;margin-bottom:4px;' +
            'font-size:12px}' +
            '#' + TOOLTIP_ID + ' .wts-tip-row{margin-top:4px}' +
            '#' + TOOLTIP_ID + ' .wts-tip-key{color:#8b949e;font-size:11px;text-transform:uppercase;' +
            'letter-spacing:.04em}' +
            '#' + TOOLTIP_ID + ' .wts-tip-val{color:#c9d1d9}' +
            '#' + TOOLTIP_ID + ' .wts-tip-ref{margin-top:6px;padding-top:6px;border-top:1px solid #30363d;' +
            'color:#8b949e;font-size:11px;font-style:italic}' +
            '#' + TOOLTIP_ID + ' .wts-tip-close{float:right;color:#8b949e;cursor:pointer;' +
            'font-size:14px;line-height:1;margin-left:8px}' +
            '#' + TOOLTIP_ID + ' .wts-tip-close:hover{color:#f85149}';
        try { document.head.appendChild(s); } catch (e) { _warn('tooltip style inject failed', e); }
        styleInjected = true;
    }

    function _ensureLayer() {
        if (!_hasDoc) return null;
        var layer = document.getElementById(TOOLTIP_ID);
        if (layer) return layer;
        layer = document.createElement('div');
        layer.id = TOOLTIP_ID;
        layer.setAttribute('role', 'tooltip');
        layer.setAttribute('aria-hidden', 'true');
        try { document.body.appendChild(layer); } catch (e) { return null; }
        // Close button delegation
        layer.addEventListener('click', function (ev) {
            var t = ev.target;
            if (t && t.className && String(t.className).indexOf('wts-tip-close') !== -1) {
                hide();
            }
        });
        return layer;
    }

    function _buildTipHTML(meta) {
        var parts = [];
        parts.push('<span class="wts-tip-close" title="Dismiss">&times;</span>');
        parts.push('<div class="wts-tip-title">' + _esc(meta._title || 'Help') + '</div>');
        if (meta.description) {
            parts.push('<div class="wts-tip-val">' + _esc(meta.description) + '</div>');
        }
        if (meta.typicalRange) {
            parts.push(
                '<div class="wts-tip-row">' +
                '<span class="wts-tip-key">Typical: </span>' +
                '<span class="wts-tip-val">' + _esc(meta.typicalRange) + '</span>' +
                '</div>'
            );
        }
        if (meta.units) {
            parts.push(
                '<div class="wts-tip-row">' +
                '<span class="wts-tip-key">Units: </span>' +
                '<span class="wts-tip-val">' + _esc(meta.units) + '</span>' +
                '</div>'
            );
        }
        if (meta.references && meta.references.length) {
            parts.push(
                '<div class="wts-tip-ref">Ref: ' + _esc(meta.references.join('; ')) + '</div>'
            );
        }
        return parts.join('');
    }

    function _positionLayer(layer, anchorEl) {
        if (!layer || !anchorEl || !anchorEl.getBoundingClientRect) return;
        var r = anchorEl.getBoundingClientRect();
        var W = (G.innerWidth || 1024);
        var H = (G.innerHeight || 768);
        // Default below the icon, left-aligned to icon.
        var top  = r.bottom + 6;
        var left = r.left;
        // Show in temporary off-screen position to measure size
        layer.style.left = '-9999px';
        layer.style.top  = '-9999px';
        layer.classList.add('visible');
        layer.setAttribute('aria-hidden', 'false');
        var lr = layer.getBoundingClientRect();
        // Clamp horizontally
        if (left + lr.width > W - 8) left = Math.max(8, W - lr.width - 8);
        if (left < 8) left = 8;
        // Flip above if would overflow bottom
        if (top + lr.height > H - 8) {
            top = r.top - lr.height - 6;
            if (top < 8) top = 8;
        }
        layer.style.left = left + 'px';
        layer.style.top  = top  + 'px';
    }

    function show(inputId, anchorEl) {
        if (!_hasDoc) return false;
        var meta = REGISTRY[inputId];
        if (!meta) {
            _warn('WTS_helpTooltips.show: unknown id', inputId);
            return false;
        }
        var titleMeta = {};
        for (var k in meta) titleMeta[k] = meta[k];
        titleMeta._title = _titleFor(inputId);
        _injectStyles();
        var layer = _ensureLayer();
        if (!layer) return false;
        layer.innerHTML = _buildTipHTML(titleMeta);
        var anchor = anchorEl;
        if (!anchor) {
            anchor = document.querySelector('[data-wts-tooltip-anchor="' + inputId + '"]') ||
                     _$(inputId) || document.body;
        }
        _positionLayer(layer, anchor);
        return true;
    }
    function hide() {
        if (!_hasDoc) return;
        var layer = _ensureLayer();
        if (!layer) return;
        layer.classList.remove('visible');
        layer.setAttribute('aria-hidden', 'true');
    }

    // Mouse-out hide with a small delay so users can move into the tooltip.
    var hideTimer = null;
    function _scheduleHide() {
        if (hideTimer) clearTimeout(hideTimer);
        hideTimer = setTimeout(function () { hide(); hideTimer = null; }, 220);
    }
    function _cancelHide() {
        if (hideTimer) { clearTimeout(hideTimer); hideTimer = null; }
    }

    // Bind hover + click events on a freshly-injected icon.
    function _bindIcon(icon, inputId) {
        if (!icon || !icon.addEventListener) return;
        icon.addEventListener('mouseenter', function () {
            _cancelHide();
            show(inputId, icon);
        });
        icon.addEventListener('mouseleave', _scheduleHide);
        icon.addEventListener('focus', function () {
            _cancelHide();
            show(inputId, icon);
        });
        icon.addEventListener('blur', _scheduleHide);
        icon.addEventListener('click', function (ev) {
            ev.preventDefault();
            ev.stopPropagation();
            _cancelHide();
            show(inputId, icon);
        });
    }

    // Bind layer hover so it stays open while the cursor is inside.
    function _bindLayerHover() {
        if (!_hasDoc) return;
        var layer = _ensureLayer();
        if (!layer || layer._hoverBound) return;
        layer._hoverBound = true;
        layer.addEventListener('mouseenter', _cancelHide);
        layer.addEventListener('mouseleave', _scheduleHide);
    }

    // ───────────────────────────────────────────────────────────────
    // refresh() — scan DOM, inject ⓘ icons next to every tagged input
    //
    // An input is considered "tagged" when its id is in the REGISTRY.
    // The icon is appended just after the input element (or its parent
    // .fg-item if the input has a sibling <label> + <input> structure).
    // ───────────────────────────────────────────────────────────────
    function _alreadyHasIcon(inputEl) {
        if (!inputEl) return false;
        if (inputEl.getAttribute && inputEl.getAttribute(INJECTED_ATTR) === '1') return true;
        // also check sibling icons
        var p = inputEl.parentNode;
        if (p && p.querySelector) {
            var existing = p.querySelector('.' + ICON_CLASS + '[data-wts-id="' + inputEl.id + '"]');
            if (existing) return true;
        }
        return false;
    }

    // Where the icon goes: an explicit <label for=id>; the caption of a
    // wrapping <label> (the input sits inside the label); else the single
    // <label> that shares the input's parent. null -> right after the input.
    function _findLabelFor(inputEl) {
        if (!inputEl || !inputEl.id) return null;
        if (!_hasDoc) return null;
        var lbl = null;
        try { lbl = document.querySelector('label[for="' + inputEl.id + '"]'); } catch (e) { lbl = null; }
        if (lbl) return lbl;
        var wrap = (typeof inputEl.closest === 'function') ? inputEl.closest('label') : null;
        if (wrap) {
            var cap = wrap.firstElementChild || null;
            if (cap && cap !== inputEl && /^(SPAN|DIV|B|STRONG)$/i.test(cap.tagName || '') &&
                !(cap.querySelector && cap.querySelector('input,select,textarea'))) return cap;
            return null;   // the input is the label's first child: icon goes after the input
        }
        var p = inputEl.parentNode;
        if (p && p.querySelectorAll) {
            var labels = p.querySelectorAll('label');
            var inputs = p.querySelectorAll('input,select,textarea');
            if (labels.length === 1 && inputs.length <= 1 && labels[0].parentNode === p) return labels[0];
        }
        // a value shown beside its name (<span>kh</span><span id=…>45</span>): the icon goes into the name. A third
        // element between the pairs would shift every later value of a two-column grid to the wrong name.
        var prev = inputEl.previousElementSibling;
        if (p && p.classList && p.classList.contains('prism-kv') && inputEl.tagName === 'SPAN' && prev && prev.tagName === 'SPAN' && !prev.id && !(prev.classList && prev.classList.contains(ICON_CLASS)) &&
            prev.textContent && !(prev.querySelector && prev.querySelector('input,select,textarea,button'))) return prev;
        return null;
    }

    function _makeIcon(id) {
        var icon = document.createElement('span');
        icon.className = ICON_CLASS;
        icon.setAttribute('role', 'button');
        icon.setAttribute('tabindex', '0');
        icon.setAttribute('aria-label', 'Help: ' + _titleFor(id));
        icon.setAttribute('data-wts-id', id);
        icon.setAttribute('data-wts-tooltip-anchor', id);
        icon.title = (REGISTRY[id] && REGISTRY[id].description) || 'Help';
        icon.innerHTML = 'i';
        _bindIcon(icon, id);
        return icon;
    }

    function _injectIconForId(inputId) {
        if (!_hasDoc) return false;
        var el = _$(inputId);
        if (!el) return false;
        if (_alreadyHasIcon(el)) return false;
        var icon = _makeIcon(inputId);
        // Mount the icon next to the label (preferred) or just after the input
        var anchorEl = _findLabelFor(el);
        if (anchorEl && anchorEl.appendChild) {
            try { anchorEl.appendChild(icon); }
            catch (e) {
                try {
                    if (el.parentNode) el.parentNode.insertBefore(icon, el.nextSibling);
                } catch (e2) {}
            }
        } else {
            try {
                if (el.parentNode) el.parentNode.insertBefore(icon, el.nextSibling);
            } catch (e) {}
        }
        try { el.setAttribute(INJECTED_ATTR, '1'); } catch (e) {}
        return true;
    }

    // Any element can ask for help with data-wts-help="<registry id>"; the
    // icon is appended inside it.
    var BOUND_ATTR = 'data-wts-help-bound';
    function _appendIcon(el, id) {
        if (!el || !REGISTRY[id]) return false;
        if (el.getAttribute && el.getAttribute(BOUND_ATTR) === id) return false;
        try {
            el.appendChild(document.createTextNode(' '));
            el.appendChild(_makeIcon(id));
            el.setAttribute(BOUND_ATTR, id);
        } catch (e) { return false; }
        return true;
    }
    function _bindAttributes() {
        var n = 0, els;
        try { els = document.querySelectorAll('[data-wts-help]'); } catch (e) { return 0; }
        for (var i = 0; i < els.length; i++) {
            if (_appendIcon(els[i], els[i].getAttribute('data-wts-help'))) n++;
        }
        return n;
    }
    // Row labels written by other layers without ids, matched by their text.
    function _bindText() {
        var n = 0;
        for (var b = 0; b < TEXT_BINDINGS.length; b++) {
            var els;
            try { els = document.querySelectorAll(TEXT_BINDINGS[b].sel); } catch (e) { continue; }
            for (var i = 0; i < els.length; i++) {
                var el = els[i];
                if (el.getAttribute && el.getAttribute(BOUND_ATTR)) continue;
                var txt = String(el.textContent || '').trim();
                var rules = TEXT_BINDINGS[b].rules;
                for (var r = 0; r < rules.length; r++) {
                    if (rules[r][0].test(txt)) { if (_appendIcon(el, rules[r][1])) n++; break; }
                }
            }
        }
        return n;
    }

    function refresh() {
        if (!_hasDoc) return 0;
        _injectStyles();
        _bindLayerHover();
        var n = 0;
        for (var id in REGISTRY) {
            if (Object.prototype.hasOwnProperty.call(REGISTRY, id)) {
                if (_injectIconForId(id)) n++;
            }
        }
        n += _bindAttributes();
        n += _bindText();
        return n;
    }

    // Auto-refresh whenever the SPA mutates its main content area.
    // We watch document.body with a MutationObserver and debounce.
    var refreshTimer = null;
    function _scheduleRefresh() {
        if (refreshTimer) return;
        refreshTimer = setTimeout(function () {
            refreshTimer = null;
            try { refresh(); } catch (e) { _warn('tooltip refresh failed', e); }
        }, 150);
    }

    function _installObserver() {
        if (!_hasDoc || !G.MutationObserver) return;
        var body = document.body;
        if (!body || body._wtsTooltipObserverInstalled) return;
        body._wtsTooltipObserverInstalled = true;
        try {
            var mo = new G.MutationObserver(function (muts) {
                // Only refresh if a mutation potentially added a tagged input
                for (var i = 0; i < muts.length; i++) {
                    if (muts[i].addedNodes && muts[i].addedNodes.length) {
                        _scheduleRefresh();
                        return;
                    }
                }
            });
            mo.observe(body, { childList: true, subtree: true });
        } catch (e) { _warn('tooltip observer failed', e); }
    }

    // ───────────────────────────────────────────────────────────────
    // Admin UI — list all registered tooltip entries (QA helper)
    // ───────────────────────────────────────────────────────────────
    function renderHelpTooltipsManager(container) {
        if (!_hasDoc || !container || !('innerHTML' in container)) return;
        var ids = list().sort();
        var rows = '';
        for (var i = 0; i < ids.length; i++) {
            var id = ids[i];
            var m = REGISTRY[id];
            rows +=
                '<tr>' +
                '<td style="padding:4px 8px;font-family:Courier New,monospace;color:#58a6ff">' +
                _esc(id) + '</td>' +
                '<td style="padding:4px 8px;color:#c9d1d9">' + _esc(m.description) + '</td>' +
                '<td style="padding:4px 8px;color:#c9d1d9">' + _esc(m.typicalRange) + '</td>' +
                '<td style="padding:4px 8px;color:#c9d1d9">' + _esc(m.units) + '</td>' +
                '<td style="padding:4px 8px;color:#8b949e;font-style:italic">' +
                _esc((m.references || []).join('; ')) + '</td>' +
                '</tr>';
        }
        container.innerHTML =
            '<div class="card">' +
            '<div class="card-title">Help Tooltip Registry (' + ids.length + ' entries)</div>' +
            '<div class="info-bar" style="margin-bottom:12px">' +
            'Read-only listing of every input tooltip currently registered. Hover any "i" badge ' +
            'next to an input to see this content in context. Calculators can append more via ' +
            'WTS_helpTooltips.define(id, { description, typicalRange, units, references? }).' +
            '</div>' +
            '<div style="max-height:520px;overflow:auto;border:1px solid #30363d;border-radius:6px">' +
            '<table style="width:100%;border-collapse:collapse;font-size:12px">' +
            '<thead style="background:#161b22;color:#8b949e;text-transform:uppercase;font-size:11px">' +
            '<tr>' +
            '<th style="padding:6px 8px;text-align:left">Input ID</th>' +
            '<th style="padding:6px 8px;text-align:left">Description</th>' +
            '<th style="padding:6px 8px;text-align:left">Typical</th>' +
            '<th style="padding:6px 8px;text-align:left">Units</th>' +
            '<th style="padding:6px 8px;text-align:left">Reference</th>' +
            '</tr></thead><tbody>' + rows + '</tbody></table></div>' +
            '<div style="margin-top:10px;color:#8b949e;font-size:11px">' +
            'Tip: refresh() re-injects icons after the page re-renders; an observer does this ' +
            'automatically when new inputs appear in the DOM.' +
            '</div>' +
            '</div>';
    }

    // ───────────────────────────────────────────────────────────────
    // Auto-init when DOM is ready (browser only)
    // ───────────────────────────────────────────────────────────────
    function _onReady(fn) {
        if (!_hasDoc) return;
        if (document.readyState === 'complete' || document.readyState === 'interactive') {
            setTimeout(fn, 0);
        } else if (document.addEventListener) {
            document.addEventListener('DOMContentLoaded', fn);
        }
    }
    _onReady(function () {
        try {
            _injectStyles();
            _ensureLayer();
            _bindLayerHover();
            _installObserver();
            refresh();
        } catch (e) { _warn('tooltip auto-init failed', e); }
    });

    // PRiSM re-renders tabs, panels and steps in place: re-scan right after
    // each render (C7 tab hook, merge pattern) and on the shared events.
    function _safeRefresh() { try { refresh(); } catch (e) { _warn('tooltip refresh failed', e); } }
    (function _hookPRiSM() {
        if (!_hasWin) return;
        try {
            G.PRiSM_tabHooks = G.PRiSM_tabHooks || {};
            var any = G.PRiSM_tabHooks.any = G.PRiSM_tabHooks.any || [];
            if (any.indexOf(_safeRefresh) === -1) any.push(_safeRefresh);
        } catch (e) {}
        if (typeof G.addEventListener === 'function') {
            ['prism:tab-open', 'prism:step-changed', 'prism:well-changed', 'prism:fit-updated'].forEach(function (ev) {
                try { G.addEventListener(ev, _scheduleRefresh); } catch (e) {}
            });
        }
    })();

    // ───────────────────────────────────────────────────────────────
    // Publish public API
    // ───────────────────────────────────────────────────────────────
    G.WTS_helpTooltips = {
        define:     define,
        defineMany: defineMany,
        refresh:    refresh,
        show:       show,
        hide:       hide,
        list:       list
    };
    G.WTS_renderHelpTooltipsManager = renderHelpTooltipsManager;

})();

// ─── END 28-help-tooltips ─────────────────────────────────────────────


// ═══════════════════════════════════════════════════════════════════════
// ─── BEGIN 29-project-save ───────────────────────────────────────────
// ═══════════════════════════════════════════════════════════════════════
// ════════════════════════════════════════════════════════════════════
// WTS — Layer 29 — Cross-Module Project Save / Load (.h2oilproj)
//
// PURPOSE
//   Capture EVERY calculator's state in a single JSON file so a user can
//   close the browser tab and pick up exactly where they left off.
//   The file format is a thin wrapper around a `modules` map: each
//   calculator registers a {read, write} pair, and save/load iterate
//   over the registry.
//
//   Default registrations cover WTS, ESD Hi-Pilot, ESD Lo-Pilot,
//   Hydrate Management, Liquid Line, Pipe Service Life, PRiSM, PVT,
//   the global units toggle (PRiSM is three modules applied in the order
//   pvt → prism_dataset → prism: well & fluid inputs with provenance, the
//   dataset, then model / params / freeze / fit / type-curve match /
//   straight-line / mode / crop; New resets all three), and — the one that carries almost all of
//   the user's typed values — `storage`: a raw snapshot of every
//   localStorage key starting with `wts_` or `h2oil_` (legacy per-
//   calculator keys, the host's universal wts_page_<page> autosave
//   records, h2oil_client_info, PRiSM keys). Preference keys (unit
//   system, sample-suppress, consent/analytics flags) are never saved,
//   loaded or cleared.
//
// PUBLIC API
//   window.WTS_project = {
//       save(filename?)         → Promise<{ blob, filename, payload }>
//       payload(meta?)          → the file object, synchronously (5.0; throws code STORE_LOADING while parked wells load)
//       saveDownload(filename?) → download (or iOS share-sheet) the file
//       saveAs()                → real "Save As" dialog where the File
//                                 System Access API exists (remembers the
//                                 file handle), else prompt + download
//       saveCurrent()           → silent write to the remembered handle,
//                                 else falls back to saveAs / download
//       open(fileInput?)        → showOpenFilePicker where available, else
//                                 clicks the given <input type=file>
//       load(file: File)        → Promise<{ loaded: [...], skipped: [...] }>
//       loadFromObject(obj, opts?) → synchronous; same shape as load result plus `ready`
//                                 (a Promise for every module write, IndexedDB included).
//                                 opts.source → the 'wts:project-loaded' detail; opts.keep:[module
//                                 names] leaves those local modules untouched (docs/ACCOUNTS-PLAN.md H3)
//       applyChanges(diff, {source}) → key-level apply without a project load (H4):
//                                 fires 'wts:project-changed' {source, keys}, never 'wts:project-loaded'
//       registerGuard(fn)       → New / Open / Open-from-file await fn({action}) → 'proceed'|'cancel'
//                                 or {decision, after(result)} (after runs only when that action
//                                 succeeded) before changing anything (H14); none registered = today's flow
//       registerToolbarItems([{id, label, run, when?, title?}]) → extra File-toolbar buttons after
//                                 Save As (H5); refreshToolbarItems() re-evaluates `when`
//       new()                   → wipe project state (keeps preferences)
//       currentFile()           → { name, hasHandle } | null
//       info()                  → { modules: [...], modifiedAt, size }
//       registerModule(name, { read, write })
//       unregisterModule(name)
//       listModules()
//   };
//   window.WTS_renderProjectToolbar(container) → mounts the File toolbar
//
// HOST HOOKS (well-testing-app.html, all optional)
//   window.WTS_pageAutosave.flush() — push the visible page's live values
//                                     into localStorage before a save
//   window.WTS_rerender({discardPending}) — repaint the current page from
//                                     storage after Open / New
//   window.__projectSaveOverride(filename, jsonText) — iOS bridge: write +
//                                     share-sheet instead of <a download>
//   'wts:autosaved' event            — drives the "● Autosaved hh:mm" status
//
// EVENTS (document)
//   'wts:project-loaded' {loaded, skipped, source?, keep?, pending} — after Open replaced storage
//                        (listeners may push a Promise into `pending`; loadFromObject's `ready` waits for it)
//   'wts:project-changed' {source, keys} — after applyChanges wrote / removed keys
//   'wts:project-new'    {cleared}         — after New cleared storage
//   'wts:projectfile'    {name, hasHandle} — current file name changed
//   Layers that cache localStorage in memory should re-read on these.
//
// FILE FORMAT (.h2oilproj — JSON)
//   {
//     "format":   "h2oilproj",
//     "version":  "1.0",
//     "generator":"H2Oil Well Testing Suite",
//     "savedAt":  "2026-04-28T12:34:56.789Z",
//     "modules":  { "<key>": <state>, ..., "storage": { keys: {k: raw}, skipped: [] } },
//     "meta":     { client?, well?, field?, notes? }
//   }
//   Files written before the `storage` module existed still load (the
//   other modules apply; nothing in localStorage is cleared).
//   Multi-well projects (29-multiwell.js) add a `wells` module: the well list
//   and one blob per inactive well; `storage` and the other modules hold the
//   active well. A file with `storage` but no `wells` opens as one well.
//
// CONVENTIONS
//   • Single outer IIFE, 'use strict'
//   • No external runtime deps — vanilla JS + Blob + FileReader
//   • Modules auto-register on load if their window globals exist; if
//     they don't, save/load just skips them (forward-compatible)
//   • Defensive: never throws on bad data — always returns / rejects
//     with a structured error
// ════════════════════════════════════════════════════════════════════

(function () {
    'use strict';

    var _hasDoc = (typeof document !== 'undefined');
    var _hasWin = (typeof window !== 'undefined');
    var G       = _hasWin ? window : (typeof globalThis !== 'undefined' ? globalThis : {});

    function _log()  { if (typeof console !== 'undefined' && console.log)  try { console.log.apply(console, arguments); }  catch (e) {} }
    function _warn() { if (typeof console !== 'undefined' && console.warn) try { console.warn.apply(console, arguments); } catch (e) {} }
    function _err()  { if (typeof console !== 'undefined' && console.error) try { console.error.apply(console, arguments); } catch (e) {} }

    function _esc(s) {
        return String(s == null ? '' : s)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    // Deep clone via JSON round-trip — keeps state isolated from
    // module internals so callers can mutate without surprise.
    function _clone(v) {
        if (v == null) return v;
        try { return JSON.parse(JSON.stringify(v)); }
        catch (e) { return null; }
    }

    function _nowISO() { return new Date().toISOString(); }


    var EXT = '.h2oilproj';

    // Keep the user's spelling/case, drop characters no file system accepts.
    function _fileName(base) {
        var s = String(base == null ? '' : base).trim().replace(/\.h2oilproj$/i, '');
        s = s.replace(/[\\\/:*?"<>|\u0000-\u001f]+/g, '-').replace(/^[.\s-]+|[.\s-]+$/g, '').substring(0, 80);
        return (s || 'project') + EXT;
    }

    function _isIOSApp() {
        if (!_hasWin) return false;
        if (G.isIOSApp === true) return true;
        try { return !!(G.Capacitor && G.Capacitor.isNativePlatform && G.Capacitor.isNativePlatform()); }
        catch (e) { return false; }
    }

    // ───────────────────────────────────────────────────────────────
    // localStorage helpers (storage module + New)
    // ───────────────────────────────────────────────────────────────
    var KEY_PREFIXES = ['wts_', 'h2oil_'];
    // Preferences / install flags — describe the user or the device, not
    // the project: never saved into a file, never overwritten or cleared.
    var PREF_KEYS = {
        'wts_unit_system': 1,            // 22-units.js STORAGE_KEY
        'wts_prism_sample_suppress': 1,  // PRiSM "don't re-seed sample data"
        'wts_prism_migrated': 1,         // one-shot DCA/PTA → PRiSM migration flag
        'wts_store_m1': 1                // 5.0 (L6): WTS_store migration marker — a device fact, never in a project file
    };
    // wts_ui_*: navigation preferences (favourites, recently used, collapsed sidebar groups).
    // wts_acct_* / wts_sync_*: web account and cloud-sync device state (docs/ACCOUNTS-PLAN.md H6).
    var PREF_RE = /consent|analytics|tracking|(^|_)ga(_|$)|subscri|entitle|purchase|^wts_ui_|^wts_acct_|^wts_sync_/i;
    // Cross-project libraries: saved in the file, restored on Open only
    // when missing locally, kept on New.
    var LIBRARY_RE = /^wts_prism_(user_curves|presets|mapping_)/;
    // "Prepared by" fields of Client & Well Info survive New.
    var PREPARER_FIELDS = ['engineer', 'position', 'company', 'eng_email'];
    var MAX_KEY_CHARS = 2 * 1024 * 1024;   // skip transient blobs bigger than ~2 MB

    function _ls() {
        try {
            var ls = (typeof localStorage !== 'undefined') ? localStorage : (G.localStorage || null);
            return (ls && typeof ls.getItem === 'function') ? ls : null;
        } catch (e) { return null; }
    }
    function _lsKeys(ls) {
        var out = [];
        if (!ls) return out;
        try {
            if (typeof ls.key === 'function' && typeof ls.length === 'number') {
                for (var i = 0; i < ls.length; i++) { var k = ls.key(i); if (k != null) out.push(k); }
            } else if (ls._ && typeof ls._ === 'object') {       // smoke-test stub
                out = Object.keys(ls._);
            }
        } catch (e) {}
        return out;
    }
    function _hasPrefix(k) {
        for (var i = 0; i < KEY_PREFIXES.length; i++) if (String(k).indexOf(KEY_PREFIXES[i]) === 0) return true;
        return false;
    }
    function _isPrefKey(k)    { return !!PREF_KEYS[k] || PREF_RE.test(String(k)); }
    function _isLibraryKey(k) { return LIBRARY_RE.test(String(k)); }
    function _isProjectKey(k) { return _hasPrefix(k) && !_isPrefKey(k); }
    // Multi-well store (29-multiwell.js): the well list 'wts_wells' and one
    // blob per INACTIVE well 'wts_well_<id>'. They travel in the file's
    // `wells` module, never in `storage`, and only the wells module clears them.
    function _isWellsKey(k) { return /^wts_wells$|^wts_well_/.test(String(k)); }

    function _readClientInfo() {
        try { return JSON.parse(_value('h2oil_client_info') || '{}') || {}; }
        catch (e) { return {}; }
    }

    // 6.3: the device storage can be full. The host keeps the text of a write that failed (window.WTS_lsLost): it is newer than what the storage holds,
    // so the file, the parked copy of a well and the mark in Save take it first. _withLost(keys, named): the keys with those added.
    function _withLost(keys, named) {
        var L = G.WTS_lsLost, l = L ? L.keys(named) : [];
        return l.length ? keys.concat(l.filter(function (k) { return keys.indexOf(k) === -1; })) : keys;
    }
    function _value(k) { var L = G.WTS_lsLost, v = L ? L.get(k) : null, ls = _ls(); return v !== null ? v : ls ? ls.getItem(k) : null; }

    // Remove every project key (keeps preferences + libraries). Keeps the
    // "Report prepared by" part of Client & Well Info.
    function _clearProjectKeys() {
        var ls = _ls();
        if (!ls) return [];
        var ci = _readClientInfo();
        var removed = [];
        var keys = _withLost(_lsKeys(ls), true);
        for (var i = 0; i < keys.length; i++) {
            var k = keys[i];
            if (!_isProjectKey(k) || _isLibraryKey(k) || _isWellsKey(k)) continue;
            try { (typeof WTS_lsRemove === 'function' ? WTS_lsRemove(k) : ls.removeItem(k)); removed.push(k); } catch (e) {}   /* ls-raw: fallback */
        }
        var keep = {}, any = false;
        for (var j = 0; j < PREPARER_FIELDS.length; j++) {
            var f = PREPARER_FIELDS[j];
            if (ci[f]) { keep[f] = ci[f]; any = true; }
        }
        if (any) { try { (typeof WTS_lsSet === 'function' ? WTS_lsSet('h2oil_client_info', JSON.stringify(keep), { raw: true }) : ls.setItem('h2oil_client_info', JSON.stringify(keep))); } catch (e) {} }   /* ls-raw: fallback */
        return removed;
    }

    function _flushAutosave() {
        try {
            if (G.WTS_pageAutosave && typeof G.WTS_pageAutosave.flush === 'function') G.WTS_pageAutosave.flush();
        } catch (e) { _warn('[WTS_project] autosave flush failed', e); }
    }

    // Repaint the visible page from storage (host hook) — after Open / New.
    function _rerender() {
        try {
            if (typeof G.WTS_rerender === 'function') G.WTS_rerender({ discardPending: true });
        } catch (e) { _warn('[WTS_project] re-render failed', e); }
    }

    // ───────────────────────────────────────────────────────────────
    // Module registry
    //
    //   MODULES[key] = {
    //     read:  () => state object (or null)
    //     write: (state) => void
    //   }
    //
    // Each module owns persistence of its OWN namespace. The project
    // layer only orchestrates and serialises.
    // ───────────────────────────────────────────────────────────────
    var MODULES = {};

    function registerModule(key, handler) {
        if (!key || typeof key !== 'string') return false;
        if (!handler || typeof handler.read !== 'function' ||
            typeof handler.write !== 'function') return false;
        MODULES[key] = handler;
        return true;
    }
    function unregisterModule(key) {
        if (MODULES[key]) { delete MODULES[key]; return true; }
        return false;
    }
    function listModules() {
        var out = [];
        for (var k in MODULES) if (Object.prototype.hasOwnProperty.call(MODULES, k)) out.push(k);
        return out;
    }

    // ───────────────────────────────────────────────────────────────
    // Default module registrations
    //
    // Each handler is registered defensively — they read from / write
    // to the canonical globals used by layers 22-27 + PRiSM. If a
    // global isn't there at save-time, the handler returns null and
    // the module is skipped in the output file.
    // ───────────────────────────────────────────────────────────────
    // Results that pages keep for each other, in WTS_state and beside it (simulator, printed reports, sizes to send on). They belong to the well and the
    // project they were worked out in: at a change of well, at New and at Open they go, or "Take from" offers the numbers of the other well (6.6).
    var RESULTS = ['WTS_lastCalc', 'WTS_pipelife_lastReport', '_agaLast', '_chokeLast', '_prvBy', '_prvLast', '_tankOut', '_ppSize', '_flKeep', '_shKeep'];
    function _forgetResults(isKept) {
        var s = G.WTS_state, k;
        if (s && typeof s === 'object') { for (k in s) if (_own(s, k) && k !== 'units' && !(isKept && isKept(k))) delete s[k]; } else G.WTS_state = {};
        RESULTS.forEach(function (n) { try { if (G[n] != null) G[n] = null; } catch (e) { /* read only somewhere: nothing to forget */ } });
    }
    function _ensureWTSState() {
        if (!G.WTS_state || typeof G.WTS_state !== 'object') G.WTS_state = {};
        return G.WTS_state;
    }

    // ───────────────────────────────────────────────────────────────
    // PRiSM state helpers (analysis state, dataset, well store)
    //
    // Saved from window.PRiSM_state: the persisted analysis fields (C8)
    // plus interpretation, model race, saved fits, rail pins and period
    // flags; other plain JSON fields ride along under `extra`. Derived or
    // library fields (model curves, presets) and the legacy `match` are not
    // saved. Shell state: PRiSM.mode / tab / multiRate. Crop window from
    // window.PRiSM_cropState. Legacy files (`activeModel`) still load.
    // ───────────────────────────────────────────────────────────────
    var PRISM_KEYS = ['model', 'params', 'paramFreeze', 'phys', 'tcMatch', 'activePlot', 'activePeriod',
                      'bourdetL', 'timeFn', 'lastFit', 'semilog', 'analysisKeyResults', 'interp',
                      'autoMatch', 'fits', 'reportPins', 'periodFlags',
                      // fit workspace (51) and gas / deliverability (52): listed so
                      // they are never dropped by the EXTRA_MAX_CHARS limit.
                      'fitWorkspace', 'branches', 'gasOpts', 'rateSkin', 'deliverability',
                      // workspace-mode state (DFIT tests, inputs, picks, summaries)
                      'dfit',
                      // 5.0 Wave 0: test design (L3), material balance (L3), decline type-curve match (L4)
                      'design', 'matbal', 'rtaMatch'];
    var PRISM_SKIP = { presets: 1, match: 1, modelCurve: 1, modelCurveData: 1, autoMatchStatus: 1,
                       project: 1, activeModel: 1, autoMatchTopN: 1, pvt: 1, crop: 1 };
    var EXTRA_MAX_CHARS = 200000;
    // Fresh analysis state as the UI layer created it (captured when this
    // layer loads, before any restore) — used by New.
    var _PRISM_TEMPLATE = (G.PRiSM_state && typeof G.PRiSM_state === 'object') ? _clone(G.PRiSM_state) : null;

    function _own(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
    function _isPlain(v) {
        if (v === null || typeof v !== 'object') return true;
        if (Array.isArray(v)) return true;
        var pr = Object.getPrototypeOf(v);
        return pr === Object.prototype || pr === null;
    }
    function _numOrNull(v) { return (typeof v === 'number' && isFinite(v)) ? v : null; }

    // Dataset copy with typed arrays turned into plain arrays (JSON-safe).
    function _plainDataset(ds) {
        if (!ds || typeof ds !== 'object') return null;
        function plain(v) {
            if (v && typeof v === 'object' && typeof v.length === 'number' && !Array.isArray(v) &&
                typeof ArrayBuffer !== 'undefined' && ArrayBuffer.isView && ArrayBuffer.isView(v)) {
                return Array.prototype.slice.call(v);
            }
            return v;
        }
        var out = {};
        for (var k in ds) {
            if (!_own(ds, k)) continue;
            var v = plain(ds[k]);
            if (v && typeof v === 'object' && !Array.isArray(v) && _isPlain(v)) {
                var o = {};
                for (var j in v) if (_own(v, j)) o[j] = plain(v[j]);
                v = o;
            }
            out[k] = v;
        }
        return _clone(out);
    }

    // Replace the contents of a window object in place (other layers keep
    // references to it).
    function _replaceInPlace(name, fresh) {
        var cur = G[name];
        if (!cur || typeof cur !== 'object' || cur === fresh) { G[name] = fresh; return; }
        var k;
        for (k in cur) if (_own(cur, k)) delete cur[k];
        for (k in fresh) if (_own(fresh, k)) cur[k] = fresh[k];
    }

    function _readPRiSM() {
        var st = G.PRiSM_state;
        if (!st || typeof st !== 'object') return null;
        var out = { schema: 2 };
        for (var i = 0; i < PRISM_KEYS.length; i++) {
            var key = PRISM_KEYS[i];
            if (st[key] === undefined) continue;
            out[key] = (st[key] === null) ? null : _clone(st[key]);
        }
        var extra = {}, nExtra = 0;
        for (var k in st) {
            if (!_own(st, k) || PRISM_KEYS.indexOf(k) >= 0 || PRISM_SKIP[k] || k.charAt(0) === '_') continue;
            var v = st[k];
            if (v === undefined || typeof v === 'function' || !_isPlain(v)) continue;
            var txt;
            try { txt = JSON.stringify(v); } catch (e) { continue; }
            if (txt == null || txt.length > EXTRA_MAX_CHARS) continue;
            extra[k] = JSON.parse(txt);
            nExtra++;
        }
        if (nExtra) out.extra = extra;
        var P = G.PRiSM;
        if (P && typeof P === 'object') {
            if (P.mode != null) out.mode = P.mode;
            if (P.tab != null) out.tab = P.tab;
            var stp = parseInt(P.step, 10);
            if (stp >= 1 && stp <= 5) out.step = stp;
            if (Array.isArray(P.multiRate)) out.multiRate = _clone(P.multiRate);
        }
        var cs = G.PRiSM_cropState;
        if (cs && typeof cs === 'object' && (cs.t_start != null || cs.t_end != null || cs.fullDataset)) {
            out.crop = { t_start: _numOrNull(cs.t_start), t_end: _numOrNull(cs.t_end),
                         i_start: _numOrNull(cs.i_start), i_end: _numOrNull(cs.i_end),
                         fullDataset: cs.fullDataset ? _plainDataset(cs.fullDataset) : null };
        }
        var ds = G.PRiSM_dataset;
        out.hasDataset = !!(ds && ds.t && ds.t.length);
        return out;
    }

    // Load: model first (through the UI layer's setter when present), then
    // parameters, then everything else; the fit is restored last.
    function _applyPRiSM(state) {
        var st = G.PRiSM_state;
        if (!st || typeof st !== 'object') st = G.PRiSM_state = {};
        var reg = G.PRiSM_MODELS || {};
        var model = (typeof state.model === 'string' && state.model) ||
                    (typeof state.activeModel === 'string' && state.activeModel) || null;
        var hasParams = !!(state.params && typeof state.params === 'object');
        if (model) {
            var viaSetter = false;
            if (reg[model] && typeof G.PRiSM_setModel === 'function') {
                try { G.PRiSM_setModel(model, { source: 'project' }); viaSetter = true; }
                catch (e) { _warn('[WTS_project] PRiSM_setModel failed', e); }
            }
            if (st.model !== model) st.model = model;
            if (!viaSetter && reg[model] && reg[model].defaults && !hasParams) {
                st.params = _clone(reg[model].defaults) || {};
            }
        }
        if (hasParams) {
            var base = (st.params && typeof st.params === 'object') ? st.params : {};
            var merged = {}, p;
            for (p in base) if (_own(base, p)) merged[p] = base[p];
            for (p in state.params) if (_own(state.params, p)) merged[p] = _clone(state.params[p]);
            st.params = merged;
        }
        if (state.paramFreeze && typeof state.paramFreeze === 'object') st.paramFreeze = _clone(state.paramFreeze);
        var later = { model: 1, params: 1, paramFreeze: 1, lastFit: 1, interp: 1 };
        for (var i = 0; i < PRISM_KEYS.length; i++) {
            var key = PRISM_KEYS[i];
            if (later[key] || !_own(state, key)) continue;
            st[key] = (state[key] === null) ? null : _clone(state[key]);
        }
        // a workspace-mode extension's own state key (ext.stateKey, e.g. 'dfit') belongs to the project: a project without it
        // must not keep the previous session's copy (built-in modes have none, so nothing changes for them)
        var MX = G.PRiSM_modeExt;
        if (MX && typeof MX === 'object') {
            for (var mk in MX) {
                if (!_own(MX, mk) || !_modeExt(mk)) continue;
                var sk = MX[mk].stateKey;
                if (typeof sk === 'string' && sk && !_own(state, sk) && !(state.extra && typeof state.extra === 'object' && _own(state.extra, sk))) delete st[sk];
            }
        }
        if (state.extra && typeof state.extra === 'object') {
            for (var x in state.extra) if (_own(state.extra, x) && !PRISM_SKIP[x] && PRISM_KEYS.indexOf(x) < 0) st[x] = _clone(state.extra[x]);
        }
        st.match = { timeShift: 0, pressShift: 0 };     // legacy field: never holds a fit
        if ('modelCurve' in st) st.modelCurve = null;   // derived; rebuilt by the UI
        st.lastFit = state.lastFit ? _clone(state.lastFit) : null;
        // Shell state
        if (!G.PRiSM || typeof G.PRiSM !== 'object') G.PRiSM = { mode: 'transient', tab: 1, multiRate: [] };
        // a built-in mode, or a registered workspace-mode extension (DFIT): entering an extension goes through PRiSM.setMode so
        // its onEnter runs; leaving one calls its onLeave first (cancels its running jobs, closes its dialogs)
        var nm = typeof state.mode === 'string' && (PRISM_BUILTIN_MODES.indexOf(state.mode) >= 0 || _modeExt(state.mode)) ? state.mode : null;
        if (nm && nm !== G.PRiSM.mode) {
            if (_modeExt(nm) && typeof G.PRiSM.setMode === 'function') {
                try { G.PRiSM.setMode(nm); } catch (e) { _warn('[WTS_project] PRiSM.setMode failed', e); }
                if (G.PRiSM.mode !== nm) { _leaveExt(nm); G.PRiSM.mode = nm; }
            } else { _leaveExt(nm); G.PRiSM.mode = nm; }
        }
        var tab = parseInt(state.tab, 10);
        if (tab >= 1 && tab <= 7) G.PRiSM.tab = tab;
        var step = parseInt(state.step, 10);
        if (step >= 1 && step <= 5) G.PRiSM.step = step;
        if (Array.isArray(state.multiRate)) G.PRiSM.multiRate = _clone(state.multiRate) || [];
        // the reading of the fit after the rate table: it is worked out with the rates of the project
        st.interp = null;
        if (st.lastFit && typeof G.PRiSM_interpretCurrentFit === 'function') {
            try { st.interp = G.PRiSM_interpretCurrentFit() || null; } catch (e) { st.interp = null; }
        }
        if (!st.interp && state.interp) st.interp = _clone(state.interp);
        var cs = G.PRiSM_cropState;
        if (cs && typeof cs === 'object') {
            var cr = (state.crop && typeof state.crop === 'object' && 't_start' in state.crop) ? state.crop : null;
            cs.t_start = cr ? _numOrNull(cr.t_start) : null;
            cs.t_end = cr ? _numOrNull(cr.t_end) : null;
            cs.i_start = cr ? _numOrNull(cr.i_start) : null;
            cs.i_end = cr ? _numOrNull(cr.i_end) : null;
            cs.fullDataset = (cr && cr.fullDataset) ? _clone(cr.fullDataset) : null;
        }
    }

    var PRISM_BUILTIN_MODES = ['transient', 'decline', 'combined'];
    function _modeExt(m) {
        if (typeof G.PRiSM_modeExtFor !== 'function') return null;
        try { return G.PRiSM_modeExtFor(m) || null; } catch (e) { return null; }
    }
    // leave the current workspace-mode extension (if any) before the mode is set to `next` directly
    function _leaveExt(next) {
        var P = G.PRiSM, ext = P && P.mode !== next ? _modeExt(P.mode) : null;
        if (ext && typeof ext.onLeave === 'function') { try { ext.onLeave(next); } catch (e) { _warn('[WTS_project] mode onLeave failed', e); } }
    }

    // New: analysis state back to the UI layer's defaults (model presets kept).
    function _resetPRiSM() {
        var st = G.PRiSM_state;
        if (!st || typeof st !== 'object') st = G.PRiSM_state = {};
        var tpl = _PRISM_TEMPLATE ? _clone(_PRISM_TEMPLATE) : null;
        if (!tpl) {
            var reg = G.PRiSM_MODELS || {};
            tpl = { model: 'homogeneous', params: _clone(reg.homogeneous && reg.homogeneous.defaults) || {},
                    paramFreeze: {}, activePlot: 'bourdet' };
        }
        var k;
        for (k in st) if (_own(st, k) && k !== 'presets') delete st[k];
        for (k in tpl) if (_own(tpl, k) && k !== 'presets') st[k] = tpl[k];
        st.match = { timeShift: 0, pressShift: 0 };
        st.lastFit = null;
        st.interp = null;
        ['semilog', 'tcMatch', 'autoMatch'].forEach(function (key) { if (key in st) st[key] = null; });
        if ('activePeriod' in st) st.activePeriod = null;
        if (G.PRiSM && typeof G.PRiSM === 'object') { _leaveExt('transient'); G.PRiSM.mode = 'transient'; G.PRiSM.tab = 1; G.PRiSM.multiRate = []; }
        var cs = G.PRiSM_cropState;
        if (cs && typeof cs === 'object') { cs.t_start = cs.t_end = cs.i_start = cs.i_end = null; cs.fullDataset = null; }
    }

    // New: well & fluid inputs back to defaults, every input marked default.
    function _resetPVT() {
        if (typeof G.PRiSM_resetWell === 'function') {
            try { G.PRiSM_resetWell({ source: 'default' }); return; } catch (e) { _warn('[WTS_project] resetWell failed', e); }
        }
        if (typeof G.PRiSM_pvt_compute !== 'function') return;
        var old = G.PRiSM_pvt, fresh = null;
        G.PRiSM_pvt = null;
        try { G.PRiSM_pvt_compute(); fresh = G.PRiSM_pvt; } catch (e) { fresh = null; }
        if (!fresh || typeof fresh !== 'object') { G.PRiSM_pvt = old; return; }
        fresh.provenance = {};
        G.PRiSM_pvt = old;
        _replaceInPlace('PRiSM_pvt', fresh);
        if (G.WTS_state && typeof G.WTS_state === 'object') G.WTS_state.pvt = null;
    }

    // After Open / New: persist the analysis state (C8) and tell the PRiSM
    // layers that inputs and results changed.
    function _prismSync(source) {
        if (!G.PRiSM_state && !G.PRiSM_pvt) return;
        try { if (typeof G.PRiSM_saveState === 'function') G.PRiSM_saveState(); } catch (e) {}
        // The well store's own debounced save may not have run before the
        // file was written: persist the restored store (same format as 16).
        var ls = _ls(), pvt = G.PRiSM_pvt;
        if (ls && pvt && typeof pvt === 'object') {
            try {
                var copy = {};
                for (var k in pvt) if (_own(pvt, k) && k !== '_computed') copy[k] = pvt[k];
                (typeof WTS_lsSet === 'function' ? WTS_lsSet('wts_prism_pvt', JSON.stringify(copy), { raw: true }) : ls.setItem('wts_prism_pvt', JSON.stringify(copy)));   /* ls-raw: fallback */
            } catch (e) {}
        }
        _emitWin('prism:well-changed', { source: source });
        _emitWin('prism:fit-updated', { source: source, modelKey: G.PRiSM_state ? G.PRiSM_state.model : null });
    }
    function _emitWin(name, detail) {
        try {
            if (_hasWin && typeof G.dispatchEvent === 'function' && typeof CustomEvent === 'function') {
                G.dispatchEvent(new CustomEvent(name, { detail: detail || {} }));
            }
        } catch (e) {}
    }

    function _registerDefaults() {
        // wts — generic WTS flow profile state (top-level WTS_state minus the
        // per-module nested keys we register separately).
        registerModule('wts', {
            read: function () {
                if (!G.WTS_state) return null;
                var s = G.WTS_state;
                var copy = {};
                var skip = { esdHiPilot: 1, esdLoPilot: 1, hydrate: 1, liquidline: 1,
                             pipelife: 1, prism: 1, pvt: 1, units: 1, clientInfo: 1 };
                for (var k in s) {
                    if (Object.prototype.hasOwnProperty.call(s, k) && !skip[k]) {
                        copy[k] = _clone(s[k]);
                    }
                }
                return copy;
            },
            write: function (state) {
                var s = _ensureWTSState();
                if (!state || typeof state !== 'object') return;
                for (var k in state) {
                    if (Object.prototype.hasOwnProperty.call(state, k)) {
                        s[k] = _clone(state[k]);
                    }
                }
            }
        });

        registerModule('esdhi', {
            read: function () {
                return (G.WTS_state && G.WTS_state.esdHiPilot) ? _clone(G.WTS_state.esdHiPilot) : null;
            },
            write: function (state) {
                var s = _ensureWTSState();
                if (state) s.esdHiPilot = _clone(state);
            }
        });

        registerModule('esdlo', {
            read: function () {
                return (G.WTS_state && G.WTS_state.esdLoPilot) ? _clone(G.WTS_state.esdLoPilot) : null;
            },
            write: function (state) {
                var s = _ensureWTSState();
                if (state) s.esdLoPilot = _clone(state);
            }
        });

        registerModule('hydrate', {
            read: function () {
                return (G.WTS_state && G.WTS_state.hydrate) ? _clone(G.WTS_state.hydrate) : null;
            },
            write: function (state) {
                var s = _ensureWTSState();
                if (state) s.hydrate = _clone(state);
            }
        });

        registerModule('liquidline', {
            read: function () {
                return (G.WTS_state && G.WTS_state.liquidline) ? _clone(G.WTS_state.liquidline) : null;
            },
            write: function (state) {
                var s = _ensureWTSState();
                if (state) s.liquidline = _clone(state);
            }
        });

        registerModule('pipelife', {
            read: function () {
                return (G.WTS_state && G.WTS_state.pipelife) ? _clone(G.WTS_state.pipelife) : null;
            },
            write: function (state) {
                var s = _ensureWTSState();
                if (state) s.pipelife = _clone(state);
            }
        });

        // PRiSM — three modules, applied in this order on Open (registry
        // order, see _applyPayload): well & fluid inputs, then the dataset,
        // then the analysis state (model, parameters, fit, match, …).
        registerModule('pvt', {
            read: function () {
                var src = G.PRiSM_pvt || (G.WTS_state && G.WTS_state.pvt) || null;
                if (!src) return null;
                var out = _clone(src);
                if (out) delete out._computed;           // derived; recomputed on load
                return out;
            },
            write: function (state) {
                if (state === null) { _resetPVT(); return; }      // New
                if (!state || typeof state !== 'object') return;
                var fresh = _clone(state);
                if (!fresh) return;
                delete fresh._computed;
                _replaceInPlace('PRiSM_pvt', fresh);
                try { if (typeof G.PRiSM_pvt_compute === 'function') G.PRiSM_pvt_compute(); } catch (e) {}
                var s = _ensureWTSState();
                s.pvt = _clone(fresh);
            }
        });

        registerModule('prism_dataset', {
            read: function () {
                if (!G.PRiSM_dataset) return null;
                // Opt-out kept for callers that set it (datasets can be large).
                if (G.PRiSM_state && G.PRiSM_state.project &&
                    G.PRiSM_state.project.includeDataset === false) return null;
                return _plainDataset(G.PRiSM_dataset);
            },
            write: function (state) {
                if (state === null) { G.PRiSM_dataset = null; return; }   // New
                if (!state || typeof state !== 'object') return;
                G.PRiSM_dataset = _clone(state);
            }
        });

        registerModule('prism', {
            read: _readPRiSM,
            write: function (state) {
                if (state === null) { _resetPRiSM(); return; }     // New
                if (!state || typeof state !== 'object') return;
                _applyPRiSM(state);
            }
        });

        registerModule('units', {
            read: function () {
                if (G.WTS_state && G.WTS_state.units) return _clone(G.WTS_state.units);
                if (G.WTS_unitsSystem) return { system: G.WTS_unitsSystem };
                return null;
            },
            write: function (state) {
                if (!state) return;
                var s = _ensureWTSState();
                s.units = _clone(state);
                if (state.system) G.WTS_unitsSystem = state.system;
                // Let units layer re-paint if it offers a hook
                if (typeof G.WTS_setUnitsSystem === 'function' && state.system) {
                    try { G.WTS_setUnitsSystem(state.system); } catch (e) {}
                }
            }
        });

        registerModule('clientinfo', {
            read: function () {
                if (G.WTS_state && G.WTS_state.clientInfo) return _clone(G.WTS_state.clientInfo);
                return null;
            },
            write: function (state) {
                if (!state) return;
                var s = _ensureWTSState();
                s.clientInfo = _clone(state);
            }
        });

        // storage — every user-typed value on every page. Raw localStorage
        // strings for keys prefixed wts_ / h2oil_ (minus preferences).
        //   read()      flushes the visible page first, skips values > 2 MB
        //   write(obj)  replaces the project keys with the file's keys
        //   write(null) clears the project keys (New)
        registerModule('storage', {
            read: function () {
                _flushAutosave();
                var ls = _ls();
                if (!ls) return null;
                var keys = _withLost(_lsKeys(ls)).filter(function (k) { return _isProjectKey(k) && !_isWellsKey(k); }).sort();
                var out = {}, skipped = [], n = 0;
                for (var i = 0; i < keys.length; i++) {
                    var v = null;
                    try { v = _value(keys[i]); } catch (e) { v = null; }
                    if (v == null) continue;
                    if (v.length > MAX_KEY_CHARS) {
                        skipped.push({ key: keys[i], chars: v.length });
                        continue;
                    }
                    out[keys[i]] = String(v);
                    n++;
                }
                if (skipped.length) {
                    _warn('[WTS_project] storage: skipped ' + skipped.length +
                          ' oversized key(s) (> 2 MB):', skipped);
                }
                return n ? { keys: out, skipped: skipped } : null;
            },
            write: function (state) {
                var ls = _ls();
                if (!ls) return;
                if (state === null) { _clearProjectKeys(); return; }        // New
                if (!state || typeof state !== 'object' || !state.keys ||
                    typeof state.keys !== 'object' || Array.isArray(state.keys)) return;   // shape check (§8.7)
                _clearProjectKeys();
                var keys = state.keys;
                for (var k in keys) {
                    if (!Object.prototype.hasOwnProperty.call(keys, k)) continue;
                    if (!_isProjectKey(k) || _isWellsKey(k) || typeof keys[k] !== 'string') continue;
                    if (_isLibraryKey(k) && ls.getItem(k) != null) continue;  // keep local library
                    try { ls.setItem(k, keys[k]); }   /* ls-raw: storage.write (load path; wts:project-loaded follows) */
                    catch (e) { _warn('[WTS_project] storage: could not write ' + k, e); if (G.WTS_lsLost) G.WTS_lsLost.put(k, keys[k]); }
                }
            }
        });
    }
    _registerDefaults();

    // Report metadata from Client & Well Info (used for the file name).
    function _defaultMeta() {
        var ci = _readClientInfo(), m = {};
        if (ci.client) m.client = String(ci.client);
        if (ci.well) m.well = String(ci.well);
        if (ci.field) m.field = String(ci.field);
        if (ci.operator) m.operator = String(ci.operator);
        return m;
    }
    function _suggestedName() {
        if (_current.name) return _current.name;
        var well = '';
        try {
            well = _readClientInfo().well ||
                   (G.WTS_state && G.WTS_state.clientInfo && G.WTS_state.clientInfo.wellName) || '';
        } catch (e) {}
        return _fileName(well || 'project');
    }

    // 6.0: a module may say it is still loading (busy() → true): its data lives in the device store, whose mirror is not complete yet
    function _busyModule() {
        for (var k in MODULES) {
            if (!Object.prototype.hasOwnProperty.call(MODULES, k) || typeof MODULES[k].busy !== 'function') continue;
            var b = false; try { b = MODULES[k].busy() === true; } catch (e) { b = false; }
            if (b) return k;
        }
        return null;
    }
    // run() at once, or after the device store has loaded when something still waits for it (the first moments after start-up)
    function _whenLoaded(run) {
        var S = G.WTS_store, wells = false;
        try { wells = !!(G.WTS_wells && typeof G.WTS_wells.storeBusy === 'function' && G.WTS_wells.storeBusy()); } catch (e) { wells = false; }
        if (!(wells || _busyModule()) || !S || typeof S.init !== 'function' || typeof G.Promise !== 'function') return run();
        // a browser may never answer when it is asked for its storage: after 8 s run() goes on and payload() gives its reason (STORE_LOADING)
        return new G.Promise(function (ok) {
            var t = typeof G.setTimeout === 'function' ? G.setTimeout(function () { ok(); }, 8000) : null, end = function () { if (t !== null && typeof G.clearTimeout === 'function') G.clearTimeout(t); ok(); };
            G.Promise.resolve(S.init()).then(end, end);
        }).then(run);
    }

    // ───────────────────────────────────────────────────────────────
    // Build the file payload by polling every registered module
    // ───────────────────────────────────────────────────────────────
    function _buildPayload(meta) {
        // 5.0 (L6): parked wells in IndexedDB whose mirror is not loaded yet (the first moments after start-up) — refuse
        // instead of writing a project without them (a module read that throws would silently drop the module).
        if (G.WTS_wells && typeof G.WTS_wells.storeBusy === 'function' && G.WTS_wells.storeBusy()) {
            var busy = new Error('STORE_LOADING: device storage is still loading the parked wells — try again in a moment');
            busy.code = 'STORE_LOADING';
            throw busy;
        }
        var late = _busyModule();
        if (late) {
            var wait = new Error('STORE_LOADING: device storage is still loading ' + late + ' — try again in a moment');
            wait.code = 'STORE_LOADING';
            throw wait;
        }
        var modules = {};
        for (var k in MODULES) {
            if (!Object.prototype.hasOwnProperty.call(MODULES, k)) continue;
            var state = null;
            try { state = MODULES[k].read(); } catch (e) {
                _warn('module read failed for ' + k, e);
                state = null;
            }
            if (state != null) modules[k] = state;
        }
        var payload = {
            format:    'h2oilproj',
            version:   '1.0',
            generator: 'H2Oil Well Testing Suite',
            savedAt:   _nowISO(),
            meta:      meta || _defaultMeta(),
            modules:   modules
        };
        return payload;
    }

    function _isThenable(v) { return !!v && (typeof v === 'object' || typeof v === 'function') && typeof v.then === 'function'; }
    function _applyPayload(payload, opts) {
        var loaded = [];
        var skipped = [];
        var kept = [], waits = [];
        var keep = (opts && Array.isArray(opts.keep)) ? opts.keep.map(String) : [];
        var isKept = function (k) { return keep.indexOf(k) !== -1; };
        if (!payload || typeof payload !== 'object') {
            return { loaded: loaded, skipped: skipped, error: 'empty payload' };
        }
        if (payload.format && payload.format !== 'h2oilproj') {
            return { loaded: loaded, skipped: skipped, error: 'wrong format: ' + payload.format };
        }
        // Drop pending debounced autosaves so they can't overwrite loaded keys.
        try { if (G.WTS_pageAutosave && G.WTS_pageAutosave.cancel) G.WTS_pageAutosave.cancel(); } catch (e) {}
        var mods = payload.modules || {};
        // A project with PRiSM state but no dataset must not inherit the
        // dataset that is open now (it is re-read from the restored inputs).
        if (_own(mods, 'prism') && mods.prism != null && !isKept('prism') && !_own(mods, 'prism_dataset') && !isKept('prism_dataset')) G.PRiSM_dataset = null;
        // A project saved before multi-well projects (or with a single well)
        // replaces the well list too: it opens as one well.
        if (_own(mods, 'storage') && mods.storage != null && !isKept('storage') && !_own(mods, 'wells') && !isKept('wells') && MODULES.wells) {
            try { MODULES.wells.write(null); } catch (e) { _warn('[WTS_project] wells reset failed', e); }
        }
        if (_own(mods, 'storage') && mods.storage != null && !isKept('storage')) _forgetResults(isKept);      // another project: no result of the one that was open
        // Apply in registry order (inputs → dataset → analysis → storage), not
        // in the file's key order, so dependent modules see their inputs.
        var order = listModules();
        for (var k in mods) if (_own(mods, k) && order.indexOf(k) === -1) skipped.push(k);
        for (var i = 0; i < order.length; i++) {
            var key = order[i];
            if (!_own(mods, key)) continue;
            if (isKept(key)) { kept.push(key); continue; }   // H3: the local module stays as it is
            // null is New's "clear" value and never written to a file (read() null → omitted): a loaded null is refused,
            // so a damaged or hostile file cannot wipe a module (docs/ACCOUNTS-PLAN.md §8.7 shape checks).
            if (mods[key] == null) { skipped.push(key); continue; }
            try {
                var w = MODULES[key].write(mods[key]);
                if (_isThenable(w)) waits.push(w);
                loaded.push(key);
            } catch (e) {
                _warn('module write failed for ' + key, e);
                skipped.push(key);
            }
        }
        var out = { loaded: loaded, skipped: skipped, error: null, _waits: waits };
        if (keep.length) out.kept = kept;
        return out;
    }

    // ───────────────────────────────────────────────────────────────
    // Save — returns a Promise<{ blob, filename, payload, json }>
    // ───────────────────────────────────────────────────────────────
    function _saveSync(filename, meta) {
        var payload = _buildPayload(meta);
        var json = JSON.stringify(payload, null, 2);
        var blob = null;
        if (typeof G.Blob === 'function') {
            try { blob = new G.Blob([json], { type: 'application/json' }); }
            catch (e) { blob = null; }
        }
        var name = filename ? _fileName(filename) : _suggestedName();
        // In node (smoke-test) Blob won't exist — fall back to a stub object.
        if (!blob || typeof blob.size !== 'number') blob = { size: json.length, type: 'application/json', _text: json };
        return { blob: blob, filename: name, payload: payload, json: json };
    }

    function save(filename, meta) { return _whenLoaded(function () { return _save(filename, meta); }); }
    function _save(filename, meta) {
        try {
            var res = _saveSync(filename, meta);
            if (typeof G.Promise === 'function') return G.Promise.resolve(res);
            return res;
        } catch (e) {
            _err('save() failed', e);
            if (typeof G.Promise === 'function') return G.Promise.reject(e);
            throw e;
        }
    }

    // Anchor download (desktop browsers without the File System Access API).
    function _download(res) {
        if (!_hasDoc) return false;
        try {
            var url = (G.URL && typeof G.URL.createObjectURL === 'function' && res.blob && !res.blob._text)
                ? G.URL.createObjectURL(res.blob) : null;
            var a = document.createElement('a');
            a.href = url || ('data:application/json;charset=utf-8,' + encodeURIComponent(res.json));
            a.download = res.filename;
            a.style.display = 'none';
            document.body.appendChild(a);
            a.click();
            setTimeout(function () {
                try { document.body.removeChild(a); } catch (e) {}
                if (url && G.URL && G.URL.revokeObjectURL) {
                    try { G.URL.revokeObjectURL(url); } catch (e) {}
                }
            }, 250);
            return true;
        } catch (e) { _warn('download could not click', e); return false; }
    }

    // Deliver a built file: iOS override (write + share sheet) or download.
    function _deliver(res) {
        if (typeof G.__projectSaveOverride === 'function') {
            return G.Promise.resolve()
                .then(function () { return G.__projectSaveOverride(res.filename, res.json); })
                .then(function (ok) {
                    if (ok === 'cancelled') { res.cancelled = true; return res; }   // the share sheet was closed: nothing saved
                    if (ok === false) { _download(res); res.method = 'download'; }
                    else res.method = 'override';
                    return res;
                }, function (e) {
                    _warn('[WTS_project] save override failed, downloading instead', e);
                    _download(res); res.method = 'download';
                    return res;
                });
        }
        _download(res);
        res.method = 'download';
        return G.Promise.resolve(res);
    }

    // ───────────────────────────────────────────────────────────────
    // saveDownload — build + deliver (download / iOS share sheet)
    // ───────────────────────────────────────────────────────────────
    function saveDownload(filename, meta) {
        try {
            var res = _saveSync(filename, meta);
            if (!_hasDoc) return (typeof G.Promise === 'function') ? G.Promise.resolve(res) : res;
            return _deliver(res);
        } catch (e) { _err('saveDownload failed', e); throw e; }
    }

    // ───────────────────────────────────────────────────────────────
    // Save / Save As with a remembered file (File System Access API)
    // ───────────────────────────────────────────────────────────────
    var _current = { handle: null, name: null };
    var PICKER_TYPES = [{ description: 'H2Oil project', accept: { 'application/json': [EXT] } }];

    function _hasSavePicker() {
        return _hasWin && typeof G.showSaveFilePicker === 'function' &&
               typeof G.__projectSaveOverride !== 'function';
    }
    function _hasOpenPicker() {
        return _hasWin && typeof G.showOpenFilePicker === 'function' && !_isIOSApp();
    }
    function _notifyFile(opened) {
        try {
            if (_hasDoc && typeof CustomEvent === 'function') {
                var d = currentFile();
                if (d && opened !== undefined) { d.opened = true; d.savedAt = opened || null; }   // 6.3: a file that was opened says when it was saved
                document.dispatchEvent(new CustomEvent('wts:projectfile', { detail: d }));
            }
        } catch (e) {}
    }
    function _setCurrent(handle, name, opened) {
        _current = { handle: handle || null, name: name || null };
        _notifyFile(opened);
    }
    function currentFile() {
        return _current.name ? { name: _current.name, hasHandle: !!_current.handle } : null;
    }

    function _writeHandle(handle, text) {
        return G.Promise.resolve()
            .then(function () {
                if (typeof handle.queryPermission !== 'function') return;
                return handle.queryPermission({ mode: 'readwrite' }).then(function (st) {
                    if (st === 'granted' || typeof handle.requestPermission !== 'function') return;
                    return handle.requestPermission({ mode: 'readwrite' }).then(function (st2) {
                        if (st2 !== 'granted') throw new Error('write permission denied');
                    });
                });
            })
            .then(function () { return handle.createWritable(); })
            .then(function (w) { return G.Promise.resolve(w.write(text)).then(function () { return w.close(); }); });
    }

    // Download fallback for Save As — ask for a name first.
    function _downloadAs(res, askName) {
        var name = res.filename;
        if (askName && typeof G.prompt === 'function') {
            var nm = G.prompt('Save project as…', name.replace(/\.h2oilproj$/i, ''));
            if (nm == null || !String(nm).trim()) return G.Promise.resolve({ cancelled: true });
            name = _fileName(nm);
        }
        res.filename = name;
        return _deliver(res).then(function (r) {
            if (r && r.cancelled) return { cancelled: true };
            _setCurrent(null, name);
            return { saved: true, filename: name, method: r.method };
        });
    }

    function _settle() { try { if (G.WTS_ui && G.WTS_ui.settle) G.WTS_ui.settle(); } catch (e) { /* the kit is optional */ } }   // 6.3: an entry that is still open counts as finished
    function saveAs() { _settle(); return _whenLoaded(_saveAs); }
    function _saveAs() {
        var res;
        try { res = _saveSync(null); } catch (e) { return G.Promise.reject(e); }
        if (_hasSavePicker()) {
            var picked;
            try {
                picked = G.showSaveFilePicker({ suggestedName: res.filename, types: PICKER_TYPES });
            } catch (e) { picked = G.Promise.reject(e); }
            return G.Promise.resolve(picked).then(function (handle) {
                return _writeHandle(handle, res.json).then(function () {
                    _setCurrent(handle, handle.name || res.filename);
                    return { saved: true, filename: _current.name, method: 'picker' };
                });
            }, function (e) {
                if (e && e.name === 'AbortError') return { cancelled: true };
                _warn('[WTS_project] save dialog unavailable, downloading instead', e);
                return _downloadAs(res, true);
            });
        }
        return _downloadAs(res, true);
    }

    function saveCurrent() { _settle(); return _whenLoaded(_saveCurrent); }
    function _saveCurrent() {
        // First Save with a dialog-capable browser = Save As (must run in the click's activation)
        if (!_current.handle && _hasSavePicker()) return saveAs();
        var res;
        try { res = _saveSync(null); } catch (e) { return G.Promise.reject(e); }
        if (_current.handle) {
            var h = _current.handle;
            return _writeHandle(h, res.json).then(function () {
                _notifyFile();
                return { saved: true, filename: _current.name, method: 'handle' };
            }, function (e) {
                _warn('[WTS_project] could not write ' + _current.name + ' — choosing a new file', e);
                return saveAs();
            });
        }
        return _downloadAs(res, false);              // no dialog API: download / share silently
    }

    // Open: native picker (remembers the handle so Save overwrites it) or
    // the hidden <input type=file>. Returns a Promise; with the <input>
    // path it resolves { deferred: true } and the input's change handler
    // does the load.
    function open(fileInput) {
        _settle();
        function viaInput() {
            if (!fileInput || typeof fileInput.click !== 'function') {
                return G.Promise.reject(new Error('no file picker available'));
            }
            try {
                // iOS greys out unknown extensions (.h2oilproj has no UTI) — accept anything there.
                if (_isIOSApp()) fileInput.removeAttribute('accept');
                else fileInput.setAttribute('accept', EXT + ',.json,application/json');
            } catch (e) {}
            fileInput.click();
            return G.Promise.resolve({ deferred: true });
        }
        if (!_hasOpenPicker()) return viaInput();
        var picked;
        try {
            picked = G.showOpenFilePicker({ multiple: false, types: [{ description: 'H2Oil project',
                     accept: { 'application/json': [EXT, '.json'] } }] });
        } catch (e) { picked = G.Promise.reject(e); }
        return G.Promise.resolve(picked).then(function (handles) {
            var h = handles && handles[0];
            if (!h) return { cancelled: true };
            return h.getFile().then(function (file) {
                return G.Promise.resolve(_guarded('open', function () { return _named(load(file), file.name); })).then(function (r) {
                    if (r && r.cancelled) return r;
                    if (r && !r.error) _setCurrent(h, file.name, r.savedAt || null);
                    if (r) r.filename = file.name;
                    return r;
                });
            });
        }, function (e) {
            if (e && e.name === 'AbortError') return { cancelled: true };
            _warn('[WTS_project] open dialog unavailable, using file input', e);
            return viaInput();
        });
    }

    // ───────────────────────────────────────────────────────────────
    // Load — accept a File (browser) or string (smoke-test)
    // ───────────────────────────────────────────────────────────────
    function load(file) {
        if (!file) {
            if (typeof G.Promise === 'function') return G.Promise.reject(new Error('no file'));
            throw new Error('no file');
        }
        // string -> parse directly
        if (typeof file === 'string') {
            return new G.Promise(function (resolve, reject) {
                try { resolve(loadFromObject(JSON.parse(file))); }
                catch (e) { reject(e); }
            });
        }
        // Plain object (e.g. parsed JSON passed in)
        if (typeof file === 'object' && file && !file.text && !file.arrayBuffer &&
            !file.name && !file._text) {
            if (typeof G.Promise === 'function') return G.Promise.resolve(loadFromObject(file));
            return loadFromObject(file);
        }
        // File / Blob from <input type=file>
        var readerCtor = G.FileReader;
        if (!readerCtor) {
            // Some environments lack FileReader; try .text()
            if (typeof file.text === 'function') {
                return file.text().then(function (txt) {
                    return loadFromObject(JSON.parse(txt));
                });
            }
            return G.Promise.reject(new Error('FileReader unavailable'));
        }
        return new G.Promise(function (resolve, reject) {
            try {
                var fr = new readerCtor();
                fr.onload = function () {
                    try {
                        var txt = (fr.result == null) ? '' : String(fr.result);
                        var obj = JSON.parse(txt);
                        resolve(loadFromObject(obj));
                    } catch (e) { reject(e); }
                };
                fr.onerror = function () { reject(fr.error || new Error('read error')); };
                fr.readAsText(file);
            } catch (e) { reject(e); }
        });
    }

    // Tell other layers (caches kept in memory) that storage was replaced.
    function _emit(name, detail) {
        try {
            if (_hasDoc && typeof CustomEvent === 'function') {
                document.dispatchEvent(new CustomEvent(name, { detail: detail || {} }));
            }
        } catch (e) {}
    }

    // loadFromObject(obj, opts?) — opts {source, keep:[module]} (H3). The result carries `ready`: a Promise that settles
    // when every module write (the gauge and build-up IndexedDB writes) and every 'wts:project-loaded' listener's pending
    // work (the build-up prune) has finished. Without opts the behaviour and the event detail are exactly as before
    // (the detail gains only the `pending` list).
    // keep rule: `keep` leaves a MODULE as it is, not the localStorage keys behind it. The storage module owns every
    // wts_* project key, PRiSM's own included (wts_prism_state, wts_prism_pvt, wts_prism_*), so keeping prism, pvt or
    // prism_dataset leaves PRiSM untouched only when 'storage' is kept too, and with it every PRiSM module (a loaded
    // prism / pvt / prism_dataset / storage re-saves the PRiSM state through _prismSync):
    // {keep:['prism','pvt','prism_dataset','storage']}. With storage loaded, storage.write replaces those keys from the
    // file (acct-host HO34 codes against this rule).
    function loadFromObject(obj, opts) {
        opts = (opts && typeof opts === 'object') ? opts : {};
        var res = _applyPayload(obj, opts);
        var waits = (res && res._waits) || [];
        if (res) delete res._waits;
        if (res && !res.error && typeof obj.savedAt === 'string' && !isNaN(Date.parse(obj.savedAt))) res.savedAt = obj.savedAt;
        if (res && !res.error && res.loaded.length) {
            var touched = ['prism', 'prism_dataset', 'pvt', 'storage'].some(function (m) { return res.loaded.indexOf(m) !== -1; });
            if (touched) _prismSync('project-load');
            var detail = { loaded: res.loaded.slice(), skipped: res.skipped.slice() };
            if (opts.source != null) detail.source = String(opts.source);
            if (res.kept && res.kept.length) detail.keep = res.kept.slice();
            if (Array.isArray(opts.keep) && opts.keep.length) detail.keep = opts.keep.map(String);
            detail.pending = [];
            _emit('wts:project-loaded', detail);
            detail.pending.forEach(function (p) { if (_isThenable(p)) waits.push(p); });
            _rerender();
        }
        if (res && typeof G.Promise === 'function') {
            var all = waits.map(function (p) { return G.Promise.resolve(p).then(null, function (e) { _warn('[WTS_project] module write failed', e); }); });
            res.ready = G.Promise.all(all).then(function () { return true; });
        }
        return res;
    }

    // ───────────────────────────────────────────────────────────────
    // applyChanges (H4) — write / remove project keys and selected modules without a project load: no key is cleared
    // first, no 'wts:project-loaded' (whose listeners prune the build-up store and reset the simulator), the open page
    // re-renders keeping its pending edits. Library keys and device preferences are refused.
    //   diff = {set:{key:raw}, remove:[keys], modules:{prism?, prism_dataset?, pvt?}}  → {applied:[keys|modules], skipped}
    // ───────────────────────────────────────────────────────────────
    var APPLY_MODULES = { pvt: 1, prism_dataset: 1, prism: 1 };
    // Keys holding one page's inputs: the universal autosave record plus the legacy per-calculator lists of that page
    // (shared with 29-multiwell.js copyPage through _internals.pageKeyMatch).
    var LEGACY_PREFIX = { fluid: ['wts_fluid_'], prv: ['wts_prv_'], liquidline: ['wts_ll_'], pipelife: ['wts_pl_', 'wts_pipelife'] };
    function _pageKeyMatch(route, k) {
        route = String(route || ''); k = String(k);
        if (!route) return false;
        if (k === 'wts_page_' + route || k === 'wts_' + route || k.indexOf('wts_' + route + '_') === 0) return true;
        var extra = _own(LEGACY_PREFIX, route) ? LEGACY_PREFIX[route] : [];
        for (var i = 0; i < extra.length; i++) if (k === extra[i] || k.indexOf(extra[i]) === 0) return true;
        return false;
    }
    function _isPlainObj(v) { return !!v && typeof v === 'object' && !Array.isArray(v); }
    function applyChanges(diff, opts) {
        opts = (opts && typeof opts === 'object') ? opts : {};
        var applied = [], skipped = [], keys = [];
        diff = (diff && typeof diff === 'object') ? diff : {};
        var set = (diff.set && typeof diff.set === 'object') ? diff.set : {};
        var rem = Array.isArray(diff.remove) ? diff.remove : [];
        var mods = (diff.modules && typeof diff.modules === 'object') ? diff.modules : {};
        var ok = function (k) { return typeof k === 'string' && _isProjectKey(k) && !_isLibraryKey(k) && !_isWellsKey(k); };
        // The pending autosave of the open page is dropped only when one of that page's own keys changes (its
        // wts_page_<route> record or one of its legacy per-calculator lists), so a debounced write cannot overwrite them.
        var curPage = null;
        try { curPage = (G.WTS_pageAutosave && typeof G.WTS_pageAutosave.page === 'function') ? G.WTS_pageAutosave.page() : null; } catch (e) { curPage = null; }
        var touchesPage = !!curPage && Object.keys(set).concat(rem).some(function (k) { return ok(k) && _pageKeyMatch(curPage, k); });
        if (touchesPage) { try { if (G.WTS_pageAutosave && G.WTS_pageAutosave.cancel) G.WTS_pageAutosave.cancel(); } catch (e) {} }
        var ls = _ls();
        Object.keys(set).forEach(function (k) {
            if (!ok(k) || typeof set[k] !== 'string' || !ls) { skipped.push(k); return; }
            var w = (typeof G.WTS_lsSet === 'function') ? G.WTS_lsSet(k, set[k]) !== false : (function () { try { ls.setItem(k, set[k]); return true; } catch (e) { return false; } })();   /* ls-raw: fallback */
            if (w) { applied.push(k); keys.push(k); } else skipped.push(k);
        });
        rem.forEach(function (k) {
            if (!ok(k) || !ls) { skipped.push(String(k)); return; }
            if (typeof G.WTS_lsRemove === 'function') G.WTS_lsRemove(k); else { try { ls.removeItem(k); } catch (e) {} }   /* ls-raw: fallback */
            applied.push(k); keys.push(k);
        });
        var prismTouched = false;
        listModules().forEach(function (m) {
            if (!_own(mods, m)) return;
            if (!APPLY_MODULES[m]) { skipped.push(m); return; }
            // As in _applyPayload: null is New's "clear" value and a module state is a plain object, so a damaged or
            // hostile diff cannot wipe or corrupt a module (docs/ACCOUNTS-PLAN.md §8.7 shape checks).
            if (!_isPlainObj(mods[m])) { skipped.push(m); return; }
            try { MODULES[m].write(mods[m]); applied.push(m); prismTouched = true; }
            catch (e) { _warn('[WTS_project] applyChanges: module write failed for ' + m, e); skipped.push(m); }
        });
        Object.keys(mods).forEach(function (m) { if (!MODULES[m] && skipped.indexOf(m) === -1) skipped.push(m); });
        if (prismTouched || keys.some(function (k) { return /^wts_prism/.test(k); })) _prismSync(opts.source != null ? String(opts.source) : 'project-change');
        if (applied.length) {
            _emit('wts:project-changed', { source: opts.source != null ? String(opts.source) : null, keys: keys.slice(), modules: applied.filter(function (k) { return !!APPLY_MODULES[k]; }) });
            try { if (typeof G.WTS_rerender === 'function') G.WTS_rerender({ discardPending: false }); } catch (e) { _warn('[WTS_project] re-render failed', e); }
        }
        return { applied: applied, skipped: skipped };
    }

    // ───────────────────────────────────────────────────────────────
    // Guards (H14): New, Open and Open-from-file ask every registered guard first. A guard returns (a Promise of)
    // 'proceed' or 'cancel' and may push or snapshot before answering. With no guard the action runs synchronously,
    // exactly as before.
    // ───────────────────────────────────────────────────────────────
    var _guards = [];
    function registerGuard(fn) {
        if (typeof fn !== 'function') return function () {};
        if (_guards.indexOf(fn) === -1) _guards.push(fn);
        return function unregister() { _guards = _guards.filter(function (g) { return g !== fn; }); };
    }
    // _guarded(action, run) → run() directly when no guard; else a Promise of run()'s result or {cancelled:true, guard:true}.
    // A guard may also answer {decision:'proceed'|'cancel', after(result)}: `after` runs once with the action's own result,
    // and only when the action succeeded (not cancelled, no error, a load that loaded something) — never on a later,
    // unrelated action (accounts review fix: no follow-up armed on a free-floating event).
    function _succeeded(res) {
        return !!res && !res.cancelled && !res.error && !(Array.isArray(res.loaded) && !res.loaded.length);
    }
    function _guarded(action, run) {
        if (!_guards.length) return run();
        var list = _guards.slice(), i = 0, afters = [];
        function next() {
            if (i >= list.length) return G.Promise.resolve(run()).then(function (res) {
                if (_succeeded(res)) afters.forEach(function (fn) { try { fn(res); } catch (e) { _warn('[WTS_project] guard follow-up failed', e); } });
                return res;
            });
            var g = list[i++], r;
            try { r = g({ action: action }); } catch (e) { r = G.Promise.reject(e); }
            return G.Promise.resolve(r).then(function (v) {
                if (v === 'cancel' || (v && v.decision === 'cancel')) return { cancelled: true, guard: true };
                if (v && typeof v.after === 'function') afters.push(v.after);
                return next();
            }, function (e) { _warn('[WTS_project] guard failed — ' + action + ' cancelled', e); return { cancelled: true, guard: true, error: (e && e.message) || String(e) }; });
        }
        return next();
    }
    function _hasGuards() { return _guards.length > 0; }
    // the file name travels on the load result, so a guard's follow-up sees it
    function _named(p, name) { return G.Promise.resolve(p).then(function (r) { if (r && typeof r === 'object' && !r.filename) r.filename = name; return r; }); }

    // ───────────────────────────────────────────────────────────────
    // New — clear every registered module's state + project keys in
    // localStorage (preferences / libraries / "prepared by" are kept)
    // ───────────────────────────────────────────────────────────────
    function newProject() {
        _settle();
        try { if (G.WTS_pageAutosave && G.WTS_pageAutosave.cancel) G.WTS_pageAutosave.cancel(); } catch (e) {}
        var cleared = [];
        for (var k in MODULES) {
            if (!Object.prototype.hasOwnProperty.call(MODULES, k)) continue;
            try {
                MODULES[k].write(null);
                cleared.push(k);
            } catch (e) { _warn('clear failed for ' + k, e); }
        }
        // Reset WTS_state to a blank object for non-module keys too.
        _forgetResults();
        // In-memory row models that outlive a page render.
        try { if (Array.isArray(G._genMotors)) G._genMotors = []; } catch (e) {}
        _prismSync('project-new');
        _setCurrent(null, null);
        _emit('wts:project-new', { cleared: cleared.slice() });
        _rerender();
        return { cleared: cleared };
    }

    // ───────────────────────────────────────────────────────────────
    // Info — describe the current in-memory project
    // ───────────────────────────────────────────────────────────────
    function info() {
        var modulesWithState = [];
        var modulesEmpty = [];
        for (var k in MODULES) {
            if (!Object.prototype.hasOwnProperty.call(MODULES, k)) continue;
            var st = null;
            try { st = MODULES[k].read(); } catch (e) {}
            if (st != null) modulesWithState.push(k);
            else modulesEmpty.push(k);
        }
        var payload;
        try { payload = _buildPayload(); } catch (e) { payload = { savedAt: null, modules: {} }; }   // 5.0: STORE_LOADING
        var size = 0;
        try { size = JSON.stringify(payload).length; } catch (e) {}
        return {
            modules:           modulesWithState,
            emptyModules:      modulesEmpty,
            registeredModules: listModules(),
            modifiedAt:        payload.savedAt,
            size:              size,
            file:              currentFile()
        };
    }

    // ───────────────────────────────────────────────────────────────
    // File toolbar UI — New | Open | Save | Save As  + status
    // ───────────────────────────────────────────────────────────────
    function _hhmm(t) {
        var d = new Date(t);
        var h = d.getHours(), m = d.getMinutes();
        return (h < 10 ? '0' : '') + h + ':' + (m < 10 ? '0' : '') + m;
    }

    // ───────────────────────────────────────────────────────────────
    // Extra toolbar items (H5): rendered after Save As in every mounted toolbar. Labels are text (escaped); `when()`
    // false hides an item; refreshToolbarItems() re-evaluates. No items registered = the toolbar is exactly as before.
    // ───────────────────────────────────────────────────────────────
    var _toolbarItems = [], _toolbars = [];
    var ITEM_ID_RE = /^[a-z][a-z0-9_-]{0,31}$/;
    function registerToolbarItems(items) {
        var n = 0;
        (Array.isArray(items) ? items : [items]).forEach(function (it) {
            if (!it || typeof it !== 'object' || !ITEM_ID_RE.test(String(it.id || '')) || typeof it.run !== 'function') return;
            _toolbarItems = _toolbarItems.filter(function (x) { return x.id !== it.id; });
            _toolbarItems.push({ id: String(it.id), label: String(it.label == null ? it.id : it.label), title: it.title == null ? '' : String(it.title),
                                 run: it.run, when: typeof it.when === 'function' ? it.when : null });
            n++;
        });
        refreshToolbarItems();
        return n;
    }
    function unregisterToolbarItem(id) {
        var before = _toolbarItems.length;
        _toolbarItems = _toolbarItems.filter(function (x) { return x.id !== String(id); });
        refreshToolbarItems();
        return _toolbarItems.length !== before;
    }
    function refreshToolbarItems() {
        _toolbars = _toolbars.filter(function (w) { return !!w && w.isConnected !== false; });
        _toolbars.forEach(_renderToolbarItems);
    }
    function _renderToolbarItems(wrap) {
        if (!wrap || !wrap.querySelector) return;
        var box = wrap.querySelector('[data-role="items"]');
        if (!_toolbarItems.length) { if (box && box.parentNode) box.parentNode.removeChild(box); return; }
        if (!box) {
            box = document.createElement('div');
            box.setAttribute('data-role', 'items');
            box.className = 'wts-g';
            var after = wrap.querySelector('[data-act="saveas"]');
            if (after && after.parentNode) after.parentNode.insertBefore(box, after.nextSibling); else wrap.appendChild(box);
        }
        box.innerHTML = '';
        var n = 0;
        _toolbarItems.forEach(function (it) {
            var show = true;
            if (it.when) { try { show = it.when() !== false; } catch (e) { show = false; } }
            if (!show) return;
            var b = document.createElement('button'), list = /▾\s*$/.test(it.label);
            b.type = 'button';
            b.setAttribute('data-item', it.id);
            b.className = 'wts-row';
            // a row needs words: a symbol alone gives way to its title. A label that ends with ▾ is a list of its own (the cloud): the row
            // has the name of the list ("Cloud projects"), what is in it ("save, open, import") stands in the tooltip
            b.textContent = /[a-z]/i.test(it.label) || !it.title ? it.label : list ? it.title.replace(/:.*$/, '') : it.title;
            if (list) { b.setAttribute('data-list', ''); var ar = document.createElement('small'); ar.setAttribute('aria-hidden', 'true'); ar.textContent = '▾'; b.appendChild(ar); }
            if (it.title) b.title = it.title;
            if (!n++) { var hr = document.createElement('hr'); hr.className = 'wts-sep'; box.appendChild(hr); }
            b.addEventListener('click', function (ev) {
                try { it.run(ev, b); } catch (e) { _warn('[WTS_project] toolbar item ' + it.id + ' failed', e); }
            });
            box.appendChild(b);
        });
    }

    function renderProjectToolbar(container) {
        if (!_hasDoc || !container || !('innerHTML' in container)) return;

        // Idempotent — do not duplicate if already mounted in the host.
        var existing = (container.querySelector)
            ? container.querySelector('[data-wts-project-toolbar="1"]') : null;
        if (existing) return;

        var wrap = document.createElement('div');
        wrap.setAttribute('data-wts-project-toolbar', '1');
        wrap.className = 'wts-m wts-file';   // 6.3: one press saves, the rest stands under the arrow (docs/UI-PLAN.md 3.2); looks: UI63 block of the page

        wrap.innerHTML =
            '<button type="button" class="wts-b wts-b--l" data-act="save" title="Save the project (all inputs on every page)"><span class="wts-dot" aria-hidden="true"></span><span data-role="savetxt">Save</span></button>' +
            '<button type="button" class="wts-b wts-b--r" data-role="filebtn" title="New, open, save as" aria-label="Project file: new, open, save as">&#9662;</button>' +
            '<div class="wts-p wts-file-p" hidden>' +
              '<div class="wts-status-l" title="Every input on every page is saved in this browser by itself"></div>' +
              '<div class="wts-status-m" data-role="msg"></div>' +
              '<div class="wts-g" data-role="file" hidden></div>' +
              '<button type="button" class="wts-row" data-act="new" title="Start a new project (clears all calculator inputs)">New project</button>' +
              '<button type="button" class="wts-row" data-act="open" title="Open a .h2oilproj project file">Open…</button>' +
              '<button type="button" class="wts-row" data-act="saveas" title="Save the project to a new file">Save as…</button>' +
            '</div>' +
            '<input type="file" data-role="picker" accept=".h2oilproj,.json,application/json" hidden>';

        try { container.appendChild(wrap); } catch (e) { return; }
        _toolbars.push(wrap);
        _renderToolbarItems(wrap);

        var HD = G.WTS_header, UI = G.WTS_ui, fileBtn = wrap.querySelector('[data-role="filebtn"]'), panel = wrap.querySelector('.wts-file-p');
        // the list of the cloud lies open when the menu opens: two presses to its rows, as before the new header. In the narrow panel it waits for a press
        function openLists() { Array.prototype.forEach.call(panel.querySelectorAll('[data-role=items]>[data-list]'), function (b) { if (!b.parentNode.querySelector('[role=menu]')) b.click(); }); }
        if (UI && UI.menu && HD) UI.menu(fileBtn, panel, { pick: '.wts-file-p>.wts-row,[data-role=file] .wts-row,[data-role=items] [role=menu] button', onOpen: function () { HD.fill(); openLists(); } });
        var msgEl  = wrap.querySelector('[data-role="msg"]');
        var msgTimer = null;

        // what = 'save': the button itself says it (Saved, Not saved); everything else is told like any finished action, a failure in the reminder line
        function _setStatus(msg, kind, what) {
            if (!msgEl) return;
            var color = (kind === 'err') ? 'var(--red,#f85149)' :
                        (kind === 'ok')  ? 'var(--green,#3fb950)' : 'var(--text2,#8b949e)';
            msgEl.style.color = color;
            msgEl.textContent = String(msg || '');
            clearTimeout(msgTimer);
            if (msg && kind !== 'err') {
                msgTimer = setTimeout(function () {
                    if (msgEl.textContent === msg) msgEl.textContent = '';
                }, 4000);
            }
            if (!HD || !UI) return;
            if (what === 'save') { if (kind === 'err') HD.failed(msg); else if (kind === 'ok') HD.saved(); return; }
            UI.note(kind === 'err' ? { id: 'wtsFileErr', text: msg, bad: true, first: true } : 'wtsFileErr');
            if (kind === 'ok') { HD.failed(null); UI.done(msg); }
        }
        if (HD) HD.saveState();

        function _errMsg(e) { return (e && e.message) ? e.message : String(e); }
        function _loadedMsg(res, name) {
            var ln = res ? (res.loaded || []).length : 0;
            var sk = res ? (res.skipped || []).length : 0;
            return 'Opened ' + (name || 'project') + ' (' + ln + ' modules' + (sk ? ', ' + sk + ' skipped' : '') + ')';
        }

        // Wire buttons.
        var btnNew    = wrap.querySelector('[data-act="new"]');
        var btnOpen   = wrap.querySelector('[data-act="open"]');
        var btnSave   = wrap.querySelector('[data-act="save"]');
        var btnSaveAs = wrap.querySelector('[data-act="saveas"]');
        var picker    = wrap.querySelector('[data-role="picker"]');

        if (btnNew) btnNew.addEventListener('click', function () {
            var ok = true;
            if (typeof G.confirm === 'function') {
                ok = G.confirm('Start a new project?\n\nAll calculator inputs on every page (and every well) will be cleared ' +
                               '(unit system and "Report prepared by" details are kept). ' +
                               'Save first if you want to keep the current project.');
            }
            if (!ok) return;
            if (!_hasGuards()) { newProject(); _setStatus('New project started.', 'ok'); return; }
            G.Promise.resolve(_guarded('new', function () { newProject(); return { done: true }; })).then(function (r) {
                if (r && r.done) _setStatus('New project started.', 'ok');
            });
        });

        if (btnOpen && picker) {
            btnOpen.addEventListener('click', function () {
                open(picker).then(function (res) {
                    if (!res || res.cancelled || res.deferred) return;
                    if (res.error) _setStatus('Open failed: ' + res.error, 'err');
                    else _setStatus(_loadedMsg(res, res.filename), 'ok');
                }, function (err) {
                    _setStatus('Open failed: ' + _errMsg(err), 'err');
                });
            });
            picker.addEventListener('change', function (ev) {
                var f = ev.target && ev.target.files && ev.target.files[0];
                if (!f) return;
                _setStatus('Opening ' + f.name + '…');
                G.Promise.resolve(_guarded('open-file', function () { return _named(load(f), f.name); })).then(function (res) {
                    if (res && res.cancelled) { _setStatus(''); picker.value = ''; return; }
                    if (res && res.error) {
                        _setStatus('Open failed: ' + res.error, 'err');
                    } else {
                        _setCurrent(null, f.name, res && res.savedAt || null);
                        _setStatus(_loadedMsg(res, f.name), 'ok');
                    }
                    picker.value = '';
                }, function (err) {
                    _setStatus('Open failed: ' + _errMsg(err), 'err');
                    picker.value = '';
                });
            });
        }

        function _afterSave(r) {
            if (!r || r.cancelled) return;
            _setStatus(r.method === 'download' ? 'Downloaded ' + r.filename :
                       r.method === 'override' ? 'Saved ' + r.filename : 'Saved.', 'ok', 'save');
        }
        function _saveErr(e) { _setStatus('Save failed: ' + _errMsg(e), 'err', 'save'); }
        if (btnSave) btnSave.addEventListener('click', function () {
            try { saveCurrent().then(_afterSave, _saveErr); } catch (e) { _saveErr(e); }
        });
        if (btnSaveAs) btnSaveAs.addEventListener('click', function () {
            try { saveAs().then(_afterSave, _saveErr); } catch (e) { _saveErr(e); }
        });
    }

    // ───────────────────────────────────────────────────────────────
    // Publish public API
    // ───────────────────────────────────────────────────────────────
    G.WTS_project = {
        save:             save,
        saveDownload:     saveDownload,
        saveAs:           saveAs,
        saveCurrent:      saveCurrent,
        open:             open,
        load:             load,
        loadFromObject:   loadFromObject,
        applyChanges:     applyChanges,
        registerGuard:    registerGuard,
        // guarded(action, run): run() now when no guard is registered, else a Promise of its result or {cancelled:true}
        guarded:          _guarded,
        registerToolbarItems: registerToolbarItems,
        unregisterToolbarItem: unregisterToolbarItem,
        refreshToolbarItems: refreshToolbarItems,
        'new':            newProject,   // reserved word — bracket-access from callers
        clearAll:         newProject,   // friendlier alias
        currentFile:      currentFile,
        info:             info,
        registerModule:   registerModule,
        unregisterModule: unregisterModule,
        listModules:      listModules,
        // Synchronous payload builder — primarily for QA / unit tests
        _buildPayload:    _buildPayload,
        // 5.0 (L6, docs/V5-PLAN.md §3.6): the public synchronous payload (the object a project file holds); parked wells come
        // from the WTS_store mirror when they live there. Throws {code:'STORE_LOADING'} while that mirror is still loading.
        payload:          function (meta) { return _buildPayload(meta); },
        // Shared with 29-multiwell.js (well switching reuses the module
        // registry: a well is a project without the job-level parts).
        _internals: {
            modules: function () { return MODULES; },
            applyPayload: _applyPayload,
            forgetResults: _forgetResults,
            ls: _ls, lsKeys: _lsKeys, value: _value, lost: _withLost,
            isProjectKey: _isProjectKey, isLibraryKey: _isLibraryKey, isWellsKey: _isWellsKey, isPrefKey: _isPrefKey,
            guarded: _guarded, pageKeyMatch: _pageKeyMatch,
            flushAutosave: _flushAutosave, prismSync: _prismSync, emit: _emit, rerender: _rerender,
            fileName: _fileName
        }
    };
    G.WTS_renderProjectToolbar = renderProjectToolbar;

    // ── Auto-mount into the page-header host (#wts_project_toolbar_host) ──
    (function _autoMountProjectToolbar() {
        if (!_hasDoc) return;
        function mount() {
            try {
                var host = G.document.getElementById('wts_project_toolbar_host');
                if (host && !host.getAttribute('data-mounted')) {
                    renderProjectToolbar(host);
                    host.setAttribute('data-mounted', '1');
                }
            } catch (e) { /* non-fatal */ }
        }
        if (G.document.readyState === 'loading' && G.document.addEventListener) {
            G.document.addEventListener('DOMContentLoaded', mount);
        } else {
            (G.setTimeout || setTimeout)(mount, 0);
        }
    })();

})();

// ─── END 29-project-save ─────────────────────────────────────────────


// ═══════════════════════════════════════════════════════════════════════
// ─── BEGIN 29-multiwell ───────────────────────────────────────────
// ═══════════════════════════════════════════════════════════════════════
// ════════════════════════════════════════════════════════════════════
// WTS — Layer 29b — Multi-well projects (ROADMAP §3 P3) and read-only
// snapshots (ROADMAP §3 P5a)
//
// STORAGE DESIGN
//   Every page keeps reading and writing exactly the keys it uses today —
//   those keys always belong to the ACTIVE well. The other wells are parked:
//
//     localStorage 'wts_wells'        { v:1, active:'w2', wells:[{id,name,created,modified,parent?}], tree? }
//         (5.5 L2, docs/V5X-PLAN.md C55-2 / W0-C2: `parent` = a field / pad node id and `tree` = {next:{f,p}, nodes:[{id, kind,
//         name, parent}]} are written only once a field or pad exists — a flat project's registry stays byte-equal to 5.3 (H1))
//     localStorage 'wts_well_<id>'    one JSON blob per INACTIVE well:
//         { v:1, savedAt, keys:{ <well-scoped key>: <raw string> },
//           modules:{ wts, esdhi, esdlo, hydrate, liquidline, pipelife,
//                     clientinfo, pvt, prism_dataset, prism } }
//
//   Well-scoped keys = the project keys of 29-project-save.js (wts_ / h2oil_
//   minus preferences) that are not libraries (PRiSM curves / presets /
//   column mappings), not the multi-well store itself and not job-level
//   settings (report templates, standard conditions). That covers the
//   wts_page_<route> autosaves, the legacy wts_<key> lists, Client & Well
//   Info (h2oil_client_info), the report snapshots, the simulator page
//   inputs and the PRiSM keys (wts_prism_state, wts_prism_pvt, wts_prism,
//   wts_prism_mrate …). `modules` holds the in-memory state (WTS_state,
//   PRiSM state / well / dataset) through the project file's own module
//   readers, so a switch restores exactly what Open would.
//
//   Switch A → B: flush the page autosave and PRiSM, write A's blob
//   (quota-safe WTS_lsSet — nothing is removed if that fails), take B's
//   blob out, remove A's keys, write B's keys, reset + re-apply the modules,
//   then 'wts:project-loaded' {source:'well'} (layers re-read their caches)
//   and a re-render. The one-well case never writes anything: without
//   'wts_wells' the project is a single well named after Client & Well Info.
//
//   Project files: the `wells` module carries the list and the inactive
//   blobs; `storage` and the other modules carry the active well as before.
//   A file without `wells` (older files, single-well projects) opens as one
//   well (29-project-save.js resets the list).
//
//   Key results per well for the comparison page are pulled from WTS_state
//   (live for the active well, the parked `wts` module for the others) and
//   from a small per-well cache 'wts_mw_results' refreshed on every
//   autosave, so values survive a reload without revisiting every page.
//
// PUBLIC API
//   window.WTS_wells = {
//     list() → [{id, name, active, created, modified}]     active() → id
//     switchTo(id) · create(name?, {duplicate}) · rename(id, name) · remove(id)
//     copyPage(fromId, route?)   copy one page's inputs into the active well
//     meta(id?, patch?)  per-well metadata in the job key 'wts_wells_meta' (5.0; tz for imports; not used for the hierarchy)
//     5.5 (lane L2, C55-2): tree() · addNode(kind, name, parentId?) · renameNode(id, name) · removeNode(id) · move(wellId, nodeId|null)
//       · siblings(wellId) · groupByClientField(); list() rows gain parent / pad / field when set; 'wts:well-changed' detail gains
//       action 'create'|'duplicate'|'rename'|'remove'|'switch'|'move'|'tree'|'copy'. Every data-changing action appends a 'well'
//       entry to the job journal (WTS_audit, read at call time; a switch is not journalled, OD55-4).
//     results(id?) → {gasdeliv, oilipr, rates, flareghg, h2sroe, wellkill, fit, buildup}
//     table() → {rows:[{key,label,unit}], wells:[…], cells:[[text]]}
//     renderPage(body)  (route 'wells')   renderSwitcher(host)
//   }
//   window.WTS_wellsPageExt = [{id, order, render(el)}]  (5.5 Wave 0, docs/V5X-PLAN.md §5.5-6): cards other modules add to the
//     'wells' page (5.5/L3 Batch run). renderPage gives each entry, in ascending order, its own <div data-mw-ext="id"> at the end of
//     #mw_root and calls render(el) once; an empty list adds nothing (the page is then byte-equal to 5.3). Push, never replace.
//   window.WTS_snapshot = { build(kind) → {filename, html} | null,
//                           share(kind) → Promise, sanitize(html) }
//     kind: 'page' (visible page report) | 'job' (Quick Report) | 'wells'
//
// No timers, polling or function wrapping (one-shot mount only).
// ════════════════════════════════════════════════════════════════════

(function () {
    'use strict';

    var _hasDoc = (typeof document !== 'undefined');
    var G = (typeof window !== 'undefined') ? window : (typeof globalThis !== 'undefined' ? globalThis : {});

    function _warn() { if (typeof console !== 'undefined' && console.warn) try { console.warn.apply(console, arguments); } catch (e) {} }

    var REG_KEY = 'wts_wells';
    var BLOB_PREFIX = 'wts_well_';
    var RESULTS_KEY = 'wts_mw_results';
    // Job-level settings shared by every well of the project.
    // 5.0 Wave 0: the metric Sm³ basis (crosscut-48-04), the site atmospheric pressure (metering-i05) and the per-well metadata
    // table are job-wide like the Std base conditions (a parked well's old copy of the basis is ignored on switch: the job value stays).
    var JOB_KEYS = { wts_report_templates: 1, wts_base_conditions: 1, wts_metric_gas_basis: 1, wts_site_patm: 1, wts_wells_meta: 1, wts_audit_journal: 1, wts_rheo_fluids: 1 };   // 5.0: the project journal is job-wide (R55-C1); 5.3: the drilling-fluid list of Cement & Completion Fluids is project-wide (XR-4)
    var META_KEY = 'wts_wells_meta';
    G.WTS_wellsPageExt = Array.isArray(G.WTS_wellsPageExt) ? G.WTS_wellsPageExt : [];   // 5.5 Wave 0: wells-page extension cards (renderPage)
    var META_MAX = 2048;   // JSON bytes per well
    // Project-file modules that hold a well's in-memory state (registry order
    // is kept by applyPayload: inputs → dataset → analysis).
    var WELL_MODULES = ['wts', 'esdhi', 'esdlo', 'hydrate', 'liquidline', 'pipelife', 'clientinfo',
                        'pvt', 'prism_dataset', 'prism'];
    // Client & Well Info fields a NEW well does not inherit.
    var CI_OWN = { well: 1, notes: 1 };
    var ID_RE = /^w[0-9]{1,6}$/;
    // 5.0 (lane L6, docs/V5-PLAN.md §3.6 / §4.6): parked wells can live in WTS_store ('well/<id>', IndexedDB with a synchronous
    // mirror) once WTS_store.migrate() has set the device marker wts_store_m1. Reads take localStorage first, then the mirror
    // (an interrupted migration is safe); writes go to the store only in store mode (marker + IndexedDB + mirror loaded), else to
    // localStorage as before. While the marker is set but the mirror is not loaded, a switch / copy / delete is refused (a miss
    // is never "an empty well"). Without IndexedDB (memory engine, the default test harness) nothing changes.
    var STORE_MARKER = 'wts_store_m1';
    var STORE_AREAS = ['well', 'prism', 'snap', 'testlog'];
    var NAME_MAX = 60;
    // 5.5 (lane L2): field / pad nodes. Ids are the kind letter + a monotonic counter (H5: never reused).
    var NODE_RE = /^[fp][0-9]{1,4}$/;
    var NODE_MAX = { field: 50, pad: 200 };
    var KIND_OF = { f: 'field', p: 'pad' };

    function _esc(s) {
        return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
            return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
        });
    }
    function _own(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
    function _num(v) { return (typeof v === 'number' && isFinite(v)) ? v : null; }
    function _parse(raw) { if (raw == null) return null; try { return JSON.parse(raw); } catch (e) { return null; } }
    function _nowISO() { return new Date().toISOString(); }
    function _I() { return (G.WTS_project && G.WTS_project._internals) || null; }
    function _ls() {
        var I = _I();
        if (I) return I.ls();
        try { return (typeof localStorage !== 'undefined') ? localStorage : null; } catch (e) { return null; }
    }
    function _keys(ls) {
        var I = _I();
        if (I) return I.lsKeys(ls);
        var out = [];
        try { for (var i = 0; i < ls.length; i++) out.push(ls.key(i)); } catch (e) {}
        return out;
    }
    // Quota-safe write (host __lsSet: evicts old report snapshots, warns once).
    function _set(k, v) {
        if (typeof G.WTS_lsSet === 'function') return G.WTS_lsSet(k, v) !== false;
        var ls = _ls();
        try { ls.setItem(k, v); return true; } catch (e) { return false; }   /* ls-raw: fallback */
    }
    // Plain write used mid-switch (no snapshot eviction into the half-swapped store).
    // H2 (docs/ACCOUNTS-PLAN.md §5.4): WTS_lsSet(k, v, {raw:true}) is the plain write (throws like setItem, no eviction) that
    // also fires the host's 'wts:ls-write'.
    function _rawSet(ls, k, v) {
        try {
            if (typeof G.WTS_lsSet === 'function') G.WTS_lsSet(k, v, { raw: true });
            else ls.setItem(k, v);   /* ls-raw: fallback */
            return true;
        } catch (e) { return false; }
    }
    function _del(ls, k) {
        if (typeof G.WTS_lsRemove === 'function') return G.WTS_lsRemove(k) !== false;
        try { ls.removeItem(k); return true; } catch (e) { return false; }   /* ls-raw: fallback */
    }
    function _isWellKey(k) {
        var I = _I();
        if (!I) return false;
        return I.isProjectKey(k) && !I.isLibraryKey(k) && !I.isWellsKey(k) && !JOB_KEYS[k];
    }
    function _emit(name, detail) {
        try {
            if (_hasDoc && typeof CustomEvent === 'function') document.dispatchEvent(new CustomEvent(name, { detail: detail || {} }));
        } catch (e) {}
    }
    function _cleanName(s) {
        return String(s == null ? '' : s).replace(/[\u0000-\u001f<>]/g, '').replace(/\s+/g, ' ').trim().substring(0, NAME_MAX);
    }
    function _ciOf(raw) { var o = _parse(raw); return (o && typeof o === 'object' && !Array.isArray(o)) ? o : {}; }
    function _ciActive() { var ls = _ls(), I = _I(); return ls ? _ciOf(I && I.value ? I.value('h2oil_client_info') : ls.getItem('h2oil_client_info')) : {}; }

    // ───────────────────────────────────────────────────────────────
    // Well list
    // ───────────────────────────────────────────────────────────────
    function _virtualReg() {
        var nm = _cleanName(_ciActive().well) || 'Well 1';
        return { v: 1, active: 'w1', wells: [{ id: 'w1', name: nm, created: null, modified: null }], virtual: true };
    }
    function _readReg() {
        var ls = _ls();
        var o = ls ? _parse(ls.getItem(REG_KEY)) : null;
        if (!o || typeof o !== 'object' || !Array.isArray(o.wells)) return _virtualReg();
        var seen = {}, wells = [];
        o.wells.forEach(function (w) {
            if (!w || typeof w !== 'object' || !ID_RE.test(String(w.id)) || seen[w.id]) return;
            seen[w.id] = 1;
            var e = { id: String(w.id), name: _cleanName(w.name) || String(w.id),
                         created: typeof w.created === 'string' ? w.created : null,
                         modified: typeof w.modified === 'string' ? w.modified : null };
            if (typeof w.parent === 'string' && NODE_RE.test(w.parent)) e.parent = w.parent;   // 5.5 H2 (kept even when dangling: H3)
            wells.push(e);
        });
        if (!wells.length) return _virtualReg();
        var active = seen[o.active] ? String(o.active) : wells[0].id;
        var reg = { v: 1, active: active, wells: wells };
        var t = _cleanTree(o.tree);
        if (t) reg.tree = t;
        return reg;
    }
    // One registry entry / registry as stored: the 5.3 fields, then `parent` and `tree` only when set (H1 / H2).
    function _regEntry(w) {
        var e = { id: w.id, name: w.name, created: w.created, modified: w.modified };
        if (typeof w.parent === 'string' && NODE_RE.test(w.parent)) e.parent = w.parent;
        return e;
    }
    function _writeReg(reg) {
        var o = { v: 1, active: reg.active, wells: reg.wells.map(_regEntry) };
        if (reg.tree) o.tree = _cleanTree(reg.tree);
        return _set(REG_KEY, JSON.stringify(o));
    }

    // ───────────────────────────────────────────────────────────────
    // 5.5 (lane L2): field / pad hierarchy (docs/V5X-PLAN.md C55-2, H1–H8)
    // ───────────────────────────────────────────────────────────────
    function _int(v) { return (typeof v === 'number' && isFinite(v) && v >= 1 && Math.floor(v) === v) ? v : 0; }
    // A stored / loaded tree → {next:{f, p}, nodes} with valid ids, kinds, names (≤ 60), pad parents that name a kept field, the
    // 50 / 200 caps and `next` repaired to at least max existing number + 1 (H5); null when there is no tree object.
    function _cleanTree(t) {
        if (!t || typeof t !== 'object' || Array.isArray(t)) return null;
        var src = Array.isArray(t.nodes) ? t.nodes : [], seen = {}, n = { field: 0, pad: 0 }, nodes = [], maxN = { f: 0, p: 0 };
        src.forEach(function (x) {
            if (!x || typeof x !== 'object' || !NODE_RE.test(String(x.id)) || seen[x.id]) return;
            var id = String(x.id), kind = KIND_OF[id.charAt(0)];
            if (x.kind != null && x.kind !== kind) return;
            if (n[kind] >= NODE_MAX[kind]) return;
            seen[id] = kind; n[kind]++;
            maxN[id.charAt(0)] = Math.max(maxN[id.charAt(0)], +id.slice(1));
            nodes.push({ id: id, kind: kind, name: _cleanName(x.name) || id, parent: (kind === 'pad' && typeof x.parent === 'string') ? x.parent : null });
        });
        nodes.forEach(function (x) { if (x.parent && seen[x.parent] !== 'field') x.parent = null; });
        var nx = (t.next && typeof t.next === 'object') ? t.next : {};
        return { next: { f: Math.max(_int(nx.f), maxN.f + 1, 1), p: Math.max(_int(nx.p), maxN.p + 1, 1) }, nodes: nodes };
    }
    function _node(reg, id) {
        var t = reg.tree;
        if (!t || id == null) return null;
        for (var i = 0; i < t.nodes.length; i++) if (t.nodes[i].id === id) return t.nodes[i];
        return null;
    }
    function _hasNodes(reg) { return !!(reg.tree && reg.tree.nodes.length); }
    // A well's place: {pad, field} nodes (null when unassigned or when its parent names no node, H3).
    function _place(reg, w) {
        var nd = w && w.parent ? _node(reg, w.parent) : null, pad = null, field = null;
        if (nd && nd.kind === 'pad') { pad = nd; field = nd.parent ? _node(reg, nd.parent) : null; }
        else if (nd) field = nd;
        return { pad: pad, field: field };
    }
    // A parent that names no node is dropped at the next user change of the hierarchy (H3: nothing is rewritten before that).
    function _prune(reg) { reg.wells.forEach(function (w) { if (w.parent && !_node(reg, w.parent)) delete w.parent; }); }
    // Group label of a well ("Alpha · Pad 1", "Alpha", "Pad 2"), '' when unassigned.
    function _groupLabel(reg, w) {
        var p = _place(reg, w);
        if (p.pad) return (p.field ? p.field.name + ' · ' : '') + p.pad.name;
        return p.field ? p.field.name : '';
    }
    function tree() {
        var reg = _readReg(), out = { fields: [], pads: [], unassigned: [], empty: !_hasNodes(reg) }, byId = {};
        (reg.tree ? reg.tree.nodes : []).forEach(function (x) {
            if (x.kind === 'field') { byId[x.id] = { id: x.id, name: x.name, pads: [], wells: [] }; out.fields.push(byId[x.id]); }
        });
        (reg.tree ? reg.tree.nodes : []).forEach(function (x) {
            if (x.kind !== 'pad') return;
            byId[x.id] = { id: x.id, name: x.name, wells: [] };
            if (x.parent && byId[x.parent]) byId[x.parent].pads.push(byId[x.id]); else out.pads.push(byId[x.id]);
        });
        reg.wells.forEach(function (w) {
            var g = (w.parent && _node(reg, w.parent)) ? byId[w.parent] : null;
            if (g) g.wells.push(w.id); else out.unassigned.push(w.id);
        });
        return out;
    }
    // Text of a node for journal entries (C55-3: kind + name + id; names shortened so the entry keeps its ids within 200 characters).
    function _an(s) { s = String(s == null ? '' : s); return s.length > 40 ? s.slice(0, 39) + '…' : s; }
    function _nodeText(reg, nd) {
        if (!nd) return 'no field or pad (unassigned)';
        var t = nd.kind + " '" + _an(nd.name) + "' (" + nd.id + ')';
        if (nd.kind === 'pad' && nd.parent) { var f = _node(reg, nd.parent); if (f) t += " in field '" + _an(f.name) + "' (" + f.id + ')'; }
        return t;
    }
    function _wellText(w) { return "Well '" + _an(w.name) + "' (" + w.id + ')'; }
    // Per-event audit (C55-3): kind 'well' into the job journal; never fails the action (a 5.0 build refuses the kind: ignored).
    function _journal(text) {
        try {
            var A = G.WTS_audit;
            if (A && !A.NOT_BUILT && typeof A.append === 'function') return A.append({ kind: 'well', route: 'wells', text: text }, { journal: 'project' });
        } catch (e) { _warn('[WTS_wells] journal entry not written', e); }
        return null;
    }
    function _treeMsg() { return 'Device storage is full, so the well list could not be saved. Nothing was changed.'; }
    // Client & Well Info "Field / Block" follows a move (H8, the rename() rule): set only when it is empty or still shows the
    // previous field's name. Active well: h2oil_client_info; parked well: its blob's copy.
    function _syncCiField(reg, w, prevField, newField) {
        if (!newField) return false;
        var follow = function (ci) { var f = typeof ci.field === 'string' ? ci.field : ''; return !f || (prevField != null && f === prevField); };
        if (w.id === reg.active) {
            try { if (G.WTS_pageAutosave && G.WTS_pageAutosave.flush) G.WTS_pageAutosave.flush(); } catch (e) {}
            var ci = _ciActive();
            if (!follow(ci) || ci.field === newField) return false;
            ci.field = newField;
            if (!_set('h2oil_client_info', JSON.stringify(ci))) return false;
            var sci = G.WTS_state && G.WTS_state.clientInfo;   // an older file's in-memory copy (the Quick Report prefers its fieldName)
            if (sci && typeof sci === 'object' && typeof sci.fieldName === 'string') sci.fieldName = newField;
            var pg = G.WTS_pageAutosave && G.WTS_pageAutosave.page ? G.WTS_pageAutosave.page() : null;
            if (pg === 'clientinfo' && _I()) _I().rerender();
            return true;
        }
        var b = _blob(w.id);
        if (!b) return false;
        var bci = _ciOf(b.keys.h2oil_client_info);
        if (!follow(bci) || bci.field === newField) return false;
        bci.field = newField;
        b.keys.h2oil_client_info = JSON.stringify(bci);
        return _writeBlob(w.id, JSON.stringify(b), false);
    }
    function _treeChanged(reg, action) { _emit('wts:well-changed', { id: reg.active, list: list(), action: action }); }
    function addNode(kind, name, parentId) {
        var reg = _readReg();
        if (kind !== 'field' && kind !== 'pad') return { ok: false, error: 'kind' };
        var nm = _cleanName(name);
        if (!nm) return { ok: false, error: 'name' };
        var par = null;
        if (parentId != null && parentId !== '') {
            var pn = _node(reg, String(parentId));
            if (kind !== 'pad' || !pn || pn.kind !== 'field') return { ok: false, error: 'parent' };
            par = pn.id;
        }
        if (!reg.tree) reg.tree = { next: { f: 1, p: 1 }, nodes: [] };
        reg.tree = _cleanTree(reg.tree);
        if (reg.tree.nodes.filter(function (x) { return x.kind === kind; }).length >= NODE_MAX[kind]) return { ok: false, error: 'too many' };
        var L = kind.charAt(0), id = L + reg.tree.next[L];
        if (!NODE_RE.test(id)) return { ok: false, error: 'too many' };
        reg.tree.next[L] += 1;
        reg.tree.nodes.push({ id: id, kind: kind, name: nm, parent: par });
        delete reg.virtual;
        _prune(reg);
        if (!_writeReg(reg)) return { ok: false, error: 'quota', message: _treeMsg() };
        var nd = _node(reg, id);
        _journal(kind.charAt(0).toUpperCase() + kind.slice(1) + ' added: ' + _nodeText(reg, nd));
        _treeChanged(reg, 'tree');
        return { ok: true, id: id };
    }
    function renameNode(id, name) {
        var reg = _readReg(), nd = _node(reg, String(id));
        if (!nd) return { ok: false, error: 'no such node' };
        var nm = _cleanName(name);
        if (!nm) return { ok: false, error: 'name' };
        if (nm === nd.name) return { ok: true, id: nd.id, unchanged: true };
        var old = nd.name;
        nd.name = nm;
        _prune(reg);
        if (!_writeReg(reg)) return { ok: false, error: 'quota', message: _treeMsg() };
        _journal(nd.kind.charAt(0).toUpperCase() + nd.kind.slice(1) + " '" + _an(old) + "' (" + nd.id + ") renamed to '" + _an(nm) + "'");
        _treeChanged(reg, 'tree');
        return { ok: true, id: nd.id };
    }
    // H4: a pad's wells go to its field (or become unassigned); a field's pads become field-less and its direct wells unassigned.
    function removeNode(id) {
        var reg = _readReg(), nd = _node(reg, String(id)), moved = 0;
        if (!nd) return { ok: false, error: 'no such node' };
        var txt = _nodeText(reg, nd);
        reg.wells.forEach(function (w) {
            if (w.parent !== nd.id) return;
            if (nd.kind === 'pad' && nd.parent) w.parent = nd.parent; else delete w.parent;
            moved++;
        });
        if (nd.kind === 'field') reg.tree.nodes.forEach(function (x) { if (x.parent === nd.id) x.parent = null; });
        reg.tree.nodes = reg.tree.nodes.filter(function (x) { return x.id !== nd.id; });
        _prune(reg);
        if (!_writeReg(reg)) return { ok: false, error: 'quota', message: _treeMsg() };
        _journal(nd.kind.charAt(0).toUpperCase() + nd.kind.slice(1) + ' removed: ' + txt + '; ' + moved + ' well' + (moved === 1 ? '' : 's') + ' moved up');
        _treeChanged(reg, 'tree');
        return { ok: true, id: nd.id, moved: moved };
    }
    function move(wellId, nodeId) {
        var reg = _readReg(), w = _find(reg, String(wellId));
        if (!w) return { ok: false, error: 'no such well' };
        var nd = null;
        if (nodeId != null && nodeId !== '') { nd = _node(reg, String(nodeId)); if (!nd) return { ok: false, error: 'no such node' }; }
        var prev = _place(reg, w), cur = w.parent && _node(reg, w.parent) ? w.parent : null;
        if ((nd ? nd.id : null) === cur) return { ok: true, id: w.id, unchanged: true };
        if (_storeBusy() && w.id !== reg.active) return { ok: false, error: 'busy', message: _busyMsg() };
        if (nd) w.parent = nd.id; else delete w.parent;
        w.modified = _nowISO();
        delete reg.virtual;
        _prune(reg);
        if (!_writeReg(reg)) return { ok: false, error: 'quota', message: _treeMsg() };
        var now = _place(reg, w);
        _syncCiField(reg, w, prev.field ? prev.field.name : null, now.field ? now.field.name : null);
        _journal(_wellText(w) + ' moved to ' + _nodeText(reg, nd));
        _treeChanged(reg, 'move');
        return { ok: true, id: w.id, parent: nd ? nd.id : null };
    }
    // Well ids on the same pad; for a well placed directly in a field, the other wells of that field (on its pads too); else [].
    function siblings(wellId) {
        var reg = _readReg(), w = _find(reg, String(wellId));
        if (!w) return [];
        var p = _place(reg, w);
        if (p.pad) return reg.wells.filter(function (x) { return x.id !== w.id && x.parent === p.pad.id; }).map(function (x) { return x.id; });
        if (p.field) return reg.wells.filter(function (x) { if (x.id === w.id) return false; var q = _place(reg, x); return q.field && q.field.id === p.field.id; }).map(function (x) { return x.id; });
        return [];
    }
    // One field node per distinct non-empty Client & Well Info "Field / Block" (an existing field of the same name, ignoring case, is
    // reused); the unassigned wells with that text move into it. Wells already in a field or on a pad stay where they are.
    function groupByClientField() {
        var reg = _readReg();
        if (_storeBusy()) return { ok: false, error: 'busy', message: _busyMsg() };
        try { if (G.WTS_pageAutosave && G.WTS_pageAutosave.flush) G.WTS_pageAutosave.flush(); } catch (e) {}
        var want = [];
        reg.wells.forEach(function (w) {
            if (w.parent && _node(reg, w.parent)) return;
            var ci = w.id === reg.active ? _ciActive() : _ciOf((_blob(w.id) || { keys: {} }).keys.h2oil_client_info);
            var f = _cleanName(ci.field);
            if (f) want.push({ w: w, f: f });
        });
        if (!want.length) return { ok: true, created: [], moved: 0 };
        if (!reg.tree) reg.tree = { next: { f: 1, p: 1 }, nodes: [] };
        reg.tree = _cleanTree(reg.tree);
        var created = [], byName = {};
        reg.tree.nodes.forEach(function (x) { if (x.kind === 'field' && !byName[x.name.toLowerCase()]) byName[x.name.toLowerCase()] = x; });
        for (var i = 0; i < want.length; i++) {
            var key = want[i].f.toLowerCase(), nd = byName[key];
            if (!nd) {
                if (reg.tree.nodes.filter(function (x) { return x.kind === 'field'; }).length >= NODE_MAX.field) return { ok: false, error: 'too many' };
                nd = { id: 'f' + reg.tree.next.f, kind: 'field', name: want[i].f, parent: null };
                reg.tree.next.f += 1;
                reg.tree.nodes.push(nd);
                byName[key] = nd;
                created.push(nd.id);
            }
            want[i].w.parent = nd.id;
        }
        delete reg.virtual;
        _prune(reg);
        if (!_writeReg(reg)) return { ok: false, error: 'quota', message: _treeMsg() };
        created.forEach(function (id) { _journal('Field added: ' + _nodeText(reg, _node(reg, id)) + ' (from Client & Well Info)'); });
        _journal('Grouped by Client & Well Info field: ' + want.length + ' well' + (want.length === 1 ? '' : 's') + ' moved, ' +
                 created.length + ' new field' + (created.length === 1 ? '' : 's'));
        _treeChanged(reg, 'tree');
        return { ok: true, created: created, moved: want.length };
    }
    function _find(reg, id) { for (var i = 0; i < reg.wells.length; i++) if (reg.wells[i].id === id) return reg.wells[i]; return null; }
    function _newId(reg) {
        var n = 0;
        reg.wells.forEach(function (w) { var m = /^w(\d+)$/.exec(w.id); if (m) n = Math.max(n, +m[1]); });
        return 'w' + (n + 1);
    }
    function _uniqueName(reg, name, skipId) {
        var base = _cleanName(name) || ('Well ' + (reg.wells.length + 1));
        var taken = {};
        reg.wells.forEach(function (w) { if (w.id !== skipId) taken[w.name.toLowerCase()] = 1; });
        if (!taken[base.toLowerCase()]) return base;
        for (var i = 2; i < 1000; i++) { var c = (base.substring(0, NAME_MAX - 6) + ' (' + i + ')'); if (!taken[c.toLowerCase()]) return c; }
        return base;
    }
    function _S() { var s = G.WTS_store; return (s && !s.NOT_BUILT && typeof s.getSync === 'function' && typeof s.ready === 'function') ? s : null; }
    function _marker() { var ls = _ls(); try { return !!(ls && ls.getItem(STORE_MARKER)); } catch (e) { return false; } }
    function _storeMode() { var S = _S(); return !!(S && _marker() && S.ready() && S.engine() === 'idb'); }
    function _storeBusy() { var S = _S(); return _marker() && !(S && S.ready() && S.engine() === 'idb'); }
    function _busyMsg() { return 'Device storage is still loading the parked wells — try again in a moment. Nothing was changed.'; }
    // The raw JSON text of a parked well: localStorage first, then the store mirror.
    function _blobRaw(id) {
        var ls = _ls(), raw = null;
        try { raw = ls ? ls.getItem(BLOB_PREFIX + id) : null; } catch (e) { raw = null; }
        if (raw != null) return raw;
        var S = _S(), v = S ? S.getSync('well/' + id) : undefined;
        return typeof v === 'string' ? v : null;
    }
    // Park a well's raw blob. plain = no snapshot eviction (mid-switch / load path).
    function _writeBlob(id, raw, plain) {
        var ls = _ls();
        if (_storeMode()) {
            var S = _S();
            try { if (ls && ls.getItem(BLOB_PREFIX + id) != null) _del(ls, BLOB_PREFIX + id); } catch (e) {}   // a stale copy would win the read
            S.put('well/' + id, raw).then(function (r) {
                if (r && r.ok) return;
                if (plain) _rawSet(_ls(), BLOB_PREFIX + id, raw); else _set(BLOB_PREFIX + id, raw);   // never lose it: back to localStorage
            });
            return true;
        }
        return plain ? _rawSet(ls, BLOB_PREFIX + id, raw) : _set(BLOB_PREFIX + id, raw);
    }
    function _delBlob(id) {
        var ls = _ls(), S = _S();
        if (S) { try { S.remove('well/' + id); } catch (e) {} }
        return ls ? _del(ls, BLOB_PREFIX + id) : true;
    }
    function _blob(id) {
        var b = _parse(_blobRaw(id));
        if (!b || typeof b !== 'object') return null;
        if (!b.keys || typeof b.keys !== 'object') b.keys = {};
        if (!b.modules || typeof b.modules !== 'object') b.modules = {};
        return b;
    }

    // ───────────────────────────────────────────────────────────────
    // Key results (comparison page)
    // ───────────────────────────────────────────────────────────────
    function _ok(o) { return !!(o && typeof o === 'object' && o.ok !== false); }
    // One group per source page; a group that is present but failed is null
    // (so a newer failed calculation hides an older cached value).
    function _extract(st) {
        var r = {};
        if (!st || typeof st !== 'object') return r;
        if (st.gasdeliv) r.gasdeliv = _ok(st.gasdeliv) ? { aof: _num(st.gasdeliv.aofCn), aofLit: _num(st.gasdeliv.aofLit), n: _num(st.gasdeliv.n) } : null;
        if (st.oilipr) r.oilipr = _ok(st.oilipr) ? { J: _num(st.oilipr.J), qmax: _num(st.oilipr.qmax) } : null;
        if (st.oilgas) r.oilgas = _ok(st.oilgas) ? { oil: _num(st.oilgas.oil_stbd), gas: _num(st.oilgas.gas_mscfd), gor: _num(st.oilgas.gor) } : null;
        if (st.sepqc) r.sepqc = _ok(st.sepqc) ? { oil: _num(st.sepqc.qOilST), gas: _num(st.sepqc.qGasCorr), gor: _num(st.sepqc.gorSTCorr) } : null;
        if (st.aga3) r.aga3 = _ok(st.aga3) ? { gas: _num(st.aga3.gas_mscfd) } : null;
        if (st.flareghg) r.flareghg = { co2e_t: _num(st.flareghg.co2e_t), co2_t: _num(st.flareghg.co2_t), so2_t: _num(st.flareghg.so2_t) };
        if (st.h2sroe) r.h2sroe = { x100: _num(st.h2sroe.x100_ft), x500: _num(st.h2sroe.x500_ft) };
        if (st.wellkill) r.wellkill = { kwf: _num(st.wellkill.kwf) };
        // v3.3 Build-up Surveillance (49-calc-buildup.js publishes WTS_state.buildup)
        if (st.buildup) r.buildup = _ok(st.buildup) ? { S: _num(st.buildup.latest && st.buildup.latest.S), dS: _num(st.buildup.dS),
            alertCode: _ALERT_LABEL[st.buildup.alertCode] ? st.buildup.alertCode : null, k: _num(st.buildup.kMedian) } : null;
        // v3.4 PRiSM DFIT (59-prism-dfit-ui.js publishes WTS_state.dfit after each analysis; docs/DFIT-PLAN.md §2.3, §2.9)
        if (st.dfit) r.dfit = _dfitOf(st.dfit);
        return r;
    }
    // Active DFIT test (closure gradient, label, p_i, k) and every test of the well (zone, datum, gradients) — numbers only.
    var _DFIT_LABEL = { high: 'High', medium: 'Medium', low: 'Low', 'not-estimable': 'Not estimable' };
    function _dfitOf(d) {
        if (!d || typeof d !== 'object') return null;
        var tests = (d.tests && typeof d.tests.length === 'number') ? Array.prototype.slice.call(d.tests, 0, 12).map(function (t) {
            t = t || {};
            var kr = (t.kRange && typeof t.kRange.length === 'number' && t.kRange.length === 2) ? [_num(t.kRange[0]), _num(t.kRange[1])] : null;
            return { zone: typeof t.zone === 'string' ? t.zone.slice(0, 40) : '', datumTvd: _num(t.datumTvd), closureGrad: _num(t.closureGrad),
                     closureLabel: _DFIT_LABEL[t.closureLabel] ? t.closureLabel : null, pi: _num(t.pi), k: _num(t.k), kRange: kr };
        }) : [];
        if (d.ok === false) return tests.length ? { ok: false, tests: tests } : null;
        var c = (d.closure && typeof d.closure === 'object') ? d.closure : {};
        var hand = _num(c.hand) != null;      // set by hand: the gradient is that of the value in use, and no label of the rules belongs to it
        return { ok: true, closureGrad: _num(d.closureGrad), closureLabel: !hand && _DFIT_LABEL[c.label] ? c.label : null, closureHand: hand || undefined, closureMode: (c.mode === 'single' || c.mode === 'range') ? c.mode : 'none',
                 pi: _num(d.pi), k: _num(d.k), kLo: _num(d.kLo), kHi: _num(d.kHi), tests: tests };
    }
    function _dfitK(r) { var x = r.dfit; if (!x || !x.ok) return null; return x.k != null ? x.k : null; }
    function _dfitNote(r) { var n = r.dfit && r.dfit.tests ? r.dfit.tests.length : 0; return n > 1 ? ' (active test of ' + n + ')' : ''; }
    // Skin-alert status codes → text (the comparison row shows a label, not a number).
    var _ALERT_LABEL = { none: 'No alert', notjudged: 'Not judged', possible: 'Possible', provisional: 'Provisional', confirmed: 'Confirmed' };
    function _fitOf(fit) {
        if (!fit || typeof fit !== 'object' || !fit.phys || typeof fit.phys !== 'object') return null;
        var k = _num(fit.phys.k), S = _num(fit.phys.S);
        if (k == null && S == null) return null;
        return { k: k, S: S, model: fit.modelKey || fit.model || null, r2: _num(fit.r2 != null ? fit.r2 : fit.R2) };
    }
    function _merge(cached, live) {
        var out = {}, k;
        if (cached && typeof cached === 'object') for (k in cached) if (_own(cached, k)) out[k] = cached[k];
        for (k in live) if (_own(live, k)) out[k] = live[k];
        return out;
    }
    function _cacheOf(raw) { var c = _parse(raw); return (c && c.r && typeof c.r === 'object') ? c.r : {}; }
    var _lastCache = null;
    function _writeResultsCache() {
        var ls = _ls();
        if (!ls || !G.WTS_state) return;
        var merged = _merge(_cacheOf(ls.getItem(RESULTS_KEY)), _extract(G.WTS_state));
        var txt = JSON.stringify({ v: 1, r: merged });
        if (txt === _lastCache && ls.getItem(RESULTS_KEY) === txt) return;
        if (_set(RESULTS_KEY, txt)) _lastCache = txt;
    }
    function _pickRates(r) {
        var src = (r.oilgas && (r.oilgas.oil != null || r.oilgas.gas != null)) ? ['oilgas', 'Oil & Gas Rate'] :
                  (r.sepqc && (r.sepqc.oil != null || r.sepqc.gas != null)) ? ['sepqc', 'Separator QC'] :
                  (r.aga3 && r.aga3.gas != null) ? ['aga3', 'AGA-3'] : null;
        if (!src) return null;
        var g = r[src[0]];
        return { oil: _num(g.oil), gas: _num(g.gas), gor: _num(g.gor), source: src[1], route: src[0] };
    }
    function results(id) {
        var reg = _readReg();
        id = id || reg.active;
        if (!_find(reg, id)) return null;
        var ls = _ls(), r, fit = null, snaps = null, old = {};
        if (id === reg.active) {
            snaps = _parse(ls && ls.getItem('wts_report_snapshots'));
            r = _merge(_cacheOf(ls && ls.getItem(RESULTS_KEY)), _extract(G.WTS_state));
            var st = G.PRiSM_state;
            fit = _fitOf(st && st.lastFit) || _fitOf((_parse(ls && ls.getItem('wts_prism_state')) || {}).lastFit);
        } else {
            var b = _blob(id) || { keys: {}, modules: {} }, m = b.modules;
            snaps = _parse(b.keys.wts_report_snapshots);
            r = _merge(_cacheOf(b.keys[RESULTS_KEY]), _extract(m.wts || {}));
            fit = _fitOf(m.prism && m.prism.lastFit) || _fitOf((_parse(b.keys.wts_prism_state) || {}).lastFit);
        }
        // results an older release worked out on a page that was corrected since then (host WTS_olderResults): the table says so
        if (snaps && typeof G.WTS_olderResults === 'function') Object.keys(snaps).forEach(function (k) { if (G.WTS_olderResults(snaps[k], k) && !(id === reg.active && G.WTS_state && G.WTS_state[k])) old[k] = true; });      // the open well: a page worked out since the start is no old result
        return { old: old, gasdeliv: r.gasdeliv || null, oilipr: r.oilipr || null, rates: _pickRates(r),
                 flareghg: r.flareghg || null, h2sroe: r.h2sroe || null, wellkill: r.wellkill || null, fit: fit,
                 buildup: r.buildup || null, dfit: r.dfit || null };
    }

    // Display: canonical field units → active unit system (22-units.js).
    function _fmt(v, d) {
        if (v == null || !isFinite(v)) return '—';
        return ((typeof (typeof window !== 'undefined' ? window : globalThis).WTS_fmtNum === 'function') ? (typeof window !== 'undefined' ? window : globalThis).WTS_fmtNum(v, 0, d) : Number(v).toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: d }));   // 4.7: the app number format
    }
    function _uv(v, cat, dp, impLabel) {
        if (v == null || !isFinite(v)) return '—';
        var U = G.WTS_units;
        if (cat && U && typeof U.getSystem === 'function' && U.getSystem() === 'metric' && typeof U.format === 'function') {
            var f = U.format(v, cat);
            return _fmt(f.value, dp) + (f.label ? ' ' + f.label : '');
        }
        return _fmt(v, dp) + (impLabel ? ' ' + impLabel : '');
    }
    var ROWS = [
        { key: 'aof',  label: 'Gas AOF (C & n)',         src: 'Gas Deliverability', get: function (r) { return r.gasdeliv && r.gasdeliv.aof; }, cat: 'gasRateSmall', dp: 0, imp: 'MSCFD' },
        { key: 'J',    label: 'Oil productivity index J', src: 'Oil IPR',          get: function (r) { return r.oilipr && r.oilipr.J; }, cat: 'productivityIndex', dp: 3, imp: 'STB/d/psi' },
        { key: 'qmax', label: 'Oil qmax (AOF)',          src: 'Oil IPR',            get: function (r) { return r.oilipr && r.oilipr.qmax; }, cat: 'liquidRate', dp: 0, imp: 'STB/d' },
        { key: 'k',    label: 'Permeability k (PRiSM fit)', src: 'PRiSM',           get: function (r) { return r.fit && r.fit.k; }, cat: 'permeability', dp: 2, imp: 'md' },
        { key: 'S',    label: 'Skin S (PRiSM fit)',      src: 'PRiSM',              get: function (r) { return r.fit && r.fit.S; }, cat: null, dp: 2, imp: '' },
        { key: 'oil',  label: 'Oil rate',                src: 'rates',              get: function (r) { return r.rates && r.rates.oil; }, cat: 'liquidRate', dp: 0, imp: 'STB/d' },
        { key: 'gas',  label: 'Gas rate',                src: 'rates',              get: function (r) { return r.rates && r.rates.gas; }, cat: 'gasRateSmall', dp: 0, imp: 'MSCFD' },
        { key: 'gor',  label: 'GOR',                     src: 'rates',              get: function (r) { return r.rates && r.rates.gor; }, cat: 'gor', dp: 0, imp: 'SCF/STB' },
        { key: 'co2e', label: 'Flare emissions CO₂e',    src: 'Flare Emissions',    get: function (r) { return r.flareghg && r.flareghg.co2e_t; }, cat: null, dp: 2, imp: 't' },
        { key: 'roe100', label: 'H₂S ROE 100 ppm',        src: 'H₂S ROE',           get: function (r) { return r.h2sroe && r.h2sroe.x100; }, cat: 'length', dp: 0, imp: 'ft' },
        { key: 'roe500', label: 'H₂S ROE 500 ppm',        src: 'H₂S ROE',           get: function (r) { return r.h2sroe && r.h2sroe.x500; }, cat: 'length', dp: 0, imp: 'ft' },
        { key: 'kwf',  label: 'Kill fluid weight',       src: 'Well Kill',          get: function (r) { return r.wellkill && r.wellkill.kwf; }, cat: 'densityLiquid', dp: 2, imp: 'ppg' },
        { key: 'buS',  label: 'Latest skin (build-up surveillance)', src: 'Build-up Surveillance', get: function (r) { return r.buildup && r.buildup.S; }, cat: null, dp: 2, imp: '' },
        { key: 'buDS', label: 'Skin change vs baseline', src: 'Build-up Surveillance', get: function (r) { return r.buildup && r.buildup.dS; }, cat: null, dp: 2, imp: '' },
        { key: 'buAlert', label: 'Skin alert',           src: 'Build-up Surveillance', get: function (r) { return r.buildup && r.buildup.alertCode; }, text: function (v) { return _ALERT_LABEL[v] || '—'; } },
        { key: 'buK',  label: 'Permeability k (build-up median)', src: 'Build-up Surveillance', get: function (r) { return r.buildup && r.buildup.k; }, cat: 'permeability', dp: 2, imp: 'md' },
        // PRiSM DFIT is field-unit only (docs/DFIT-PLAN.md §7.15): no unit category, values in psi/ft, psia and md
        { key: 'dfGrad', label: 'Closure gradient (DFIT)', src: 'PRiSM DFIT', get: function (r) { return r.dfit && r.dfit.ok ? r.dfit.closureGrad : null; },
          text: function (v, r) { return v == null ? '—' : _fmt(v, 3) + ' psi/ft' + _dfitNote(r); } },
        { key: 'dfLabel', label: 'Closure label (DFIT)', src: 'PRiSM DFIT', get: function (r) { return r.dfit && r.dfit.ok ? (r.dfit.closureHand ? 'hand' : r.dfit.closureLabel) : null; },
          text: function (v, r) { return v === 'hand' ? 'Set by hand' : v ? _DFIT_LABEL[v] + (r.dfit.closureMode === 'range' ? ' (range)' : '') : '—'; } },
        { key: 'dfPi', label: 'Reservoir pressure p_i (DFIT)', src: 'PRiSM DFIT', get: function (r) { return r.dfit && r.dfit.ok ? r.dfit.pi : null; },
          text: function (v) { return v == null ? '—' : _fmt(v, 0) + ' psia'; } },
        { key: 'dfK', label: 'Permeability k (DFIT after-closure)', src: 'PRiSM DFIT', get: _dfitK,
          text: function (v, r) { var x = r.dfit; var p3 = function (n) { return Number(n).toPrecision(3); }; if (v != null) return p3(v) + ' md'; return (x && x.ok && x.kLo != null && x.kHi != null) ? p3(x.kLo) + '–' + p3(x.kHi) + ' md' : '—'; } }
    ];
    var OLD_ROUTE = { co2e: 'flareghg', roe100: 'h2sroe', roe500: 'h2sroe', kwf: 'wellkill' };      // the pages whose results can be of an older release; the rates name theirs
    // Comparison table: one row per result, one column per well.
    function table() {
        var reg = _readReg();
        var wells = reg.wells.map(function (w) { return { id: w.id, name: w.name, active: w.id === reg.active, r: results(w.id) || {} }; });
        var cells = ROWS.map(function (row) {
            return wells.map(function (w) { var v = row.get(w.r), o = v != null && w.r.old && w.r.old[row.src === 'rates' ? w.r.rates && w.r.rates.route : OLD_ROUTE[row.key]]; return row.text ? row.text(v, w.r) : _uv(v == null ? null : v, row.cat, row.dp, row.imp) + (o ? ' (older release)' : ''); });
        });
        var srcRow = wells.map(function (w) { return (w.r.rates && w.r.rates.source) || '—'; });
        var out = { rows: ROWS.map(function (r) { return { key: r.key, label: r.label, src: r.src }; }), wells: wells, cells: cells, rateSource: srcRow };
        // 5.5: field / pad of each well (a header row on the page and the snapshot), only when a field or pad exists
        if (_hasNodes(reg)) out.groups = reg.wells.map(function (w) { return _groupLabel(reg, w) || '—'; });
        return out;
    }

    // ───────────────────────────────────────────────────────────────
    // Capture / restore the active well
    // ───────────────────────────────────────────────────────────────
    function _persistPrism() {
        try { if (typeof G.PRiSM_saveState === 'function' && G.PRiSM_state) G.PRiSM_saveState(); } catch (e) {}
        var pvt = G.PRiSM_pvt, ls = _ls();
        if (ls && pvt && typeof pvt === 'object') {
            var copy = {};
            for (var k in pvt) if (_own(pvt, k) && k !== '_computed') copy[k] = pvt[k];
            try { (typeof WTS_lsSet === 'function' ? WTS_lsSet('wts_prism_pvt', JSON.stringify(copy), { raw: true }) : ls.setItem('wts_prism_pvt', JSON.stringify(copy))); } catch (e) {}   /* ls-raw: fallback */
        }
    }
    function _capture(opts) {
        var I = _I(), ls = _ls();
        var light = !!(opts && opts.light);
        // light (captureWell): flush the page only when it has unsaved edits and leave the results cache alone, so two
        // captures with no edit between them are equal apart from savedAt (docs/ACCOUNTS-PLAN.md H13, §6.1)
        var PA = G.WTS_pageAutosave;
        if (light && PA && typeof PA.flushIfDirty === 'function') { try { PA.flushIfDirty(); } catch (e) {} } else I.flushAutosave();
        _persistPrism();
        if (!light) _writeResultsCache();
        var keys = {}, all = I.lost ? I.lost(_keys(ls)) : _keys(ls);
        for (var i = 0; i < all.length; i++) {
            if (!_isWellKey(all[i])) continue;
            var v = null;
            try { v = I.value ? I.value(all[i]) : ls.getItem(all[i]); } catch (e) {}   // 6.3: a text that did not fit into the storage is newer than the stored one
            if (v != null) keys[all[i]] = String(v);
        }
        var M = I.modules(), mods = {};
        WELL_MODULES.forEach(function (name) {
            if (!M[name]) return;
            try { var st = M[name].read(); if (st != null) mods[name] = st; }
            catch (e) { _warn('[WTS_wells] could not read ' + name, e); }
        });
        return { v: 1, savedAt: _nowISO(), keys: keys, modules: mods };
    }
    function _clearActive(ls) {
        var I = _I(), all = _keys(ls);
        (I && I.lost ? I.lost(all, true) : all).filter(_isWellKey).forEach(function (k) { _del(ls, k); });
    }
    // In-memory state back to "no well loaded" (keeps the unit system).
    function _resetMemory() {
        var M = _I().modules();
        if (_I().forgetResults) _I().forgetResults();      // WTS_state and the results beside it (simulator …)
        try { if (Array.isArray(G._genMotors)) G._genMotors = []; } catch (e) {}
        ['pvt', 'prism_dataset', 'prism'].forEach(function (name) {
            if (M[name]) try { M[name].write(null); } catch (e) { _warn('[WTS_wells] reset ' + name, e); }
        });
    }
    function _writeKeys(ls, keys) {
        var failed = [];
        for (var k in keys) {
            if (!_own(keys, k) || typeof keys[k] !== 'string' || !_isWellKey(k)) continue;
            if (!_rawSet(ls, k, keys[k])) failed.push(k);
        }
        return failed;
    }
    function _applyModules(mods) {
        var I = _I();
        I.applyPayload({ format: 'h2oilproj', modules: mods || {} });
    }
    function _after(source, id) {
        var I = _I();
        _lastCache = null;
        try { I.prismSync(source); } catch (e) {}
        I.emit('wts:project-loaded', { loaded: WELL_MODULES.slice(), skipped: [], source: 'well', well: id });
        _emit('wts:well-changed', { id: id, list: list(), action: AFTER_ACTION[source] || 'switch' });
        I.rerender();
    }
    var AFTER_ACTION = { 'well-switch': 'switch', 'well-new': 'create', 'well-duplicate': 'duplicate' };   // 5.5: detail.action
    function _cancelAutosave() {
        try { if (G.WTS_pageAutosave && G.WTS_pageAutosave.cancel) G.WTS_pageAutosave.cancel(); } catch (e) {}
    }
    function _quotaMsg() {
        return 'Device storage is full, so the current well could not be parked. Nothing was changed. ' +
               'Press Save to keep a copy, then delete a well or unused data.';
    }
    // Park the active well in its blob (quota-safe). Returns the capture or null.
    function _park(reg) {
        var cur = _capture();
        var w = _find(reg, reg.active);
        if (w) w.modified = cur.savedAt;
        if (!_writeBlob(reg.active, JSON.stringify(cur), false)) return null;
        return cur;
    }

    // captureWell(id) (H13) → the _capture() shape {v, savedAt, keys, modules} for any well: the active one from live
    // storage and modules, a parked one from its blob (a copy); null for an unknown id. Writes nothing but the pending
    // page edits and the PRiSM state the active capture always flushes.
    function captureWell(id) {
        if (!_I()) return null;
        var reg = _readReg();
        id = id == null ? reg.active : String(id);
        if (id === reg.active || (!reg.wells.length && id === reg.active)) return _capture({ light: true });
        if (!_find(reg, id)) return null;
        var b = _blob(id);
        return b ? JSON.parse(JSON.stringify(b)) : null;
    }

    function list() {
        var reg = _readReg();
        return reg.wells.map(function (w) {
            var r = { id: w.id, name: w.name, active: w.id === reg.active, created: w.created, modified: w.modified };
            var p = _place(reg, w);   // 5.5: only when set (a dangling parent reads as unassigned, H3)
            if (p.pad || p.field) { r.parent = w.parent; if (p.pad) r.pad = p.pad.name; if (p.field) r.field = p.field.name; }
            return r;
        });
    }
    function active() { return _readReg().active; }

    // 5.0 Wave 0 (docs/V5-PLAN.md §3.9 item 3): per-well metadata, additive. meta(id?) → a copy of the well's object ({} when none);
    // meta(id, patch) merges plain JSON values (null removes a field) into the job-wide key 'wts_wells_meta' = {<id>: {…}} and returns
    // {ok, meta}. Known field: tz = the site time zone '+hh:mm' / '-hh:mm' (L2 import). Nothing is written for a read or an unknown id.
    function meta(id, patch) {
        var reg = _readReg();
        id = String(id || reg.active);
        if (!_find(reg, id)) return patch === undefined ? {} : { ok: false, error: 'no such well' };
        var ls = _ls();
        var all = ls ? _parse(ls.getItem(META_KEY)) : null;
        if (!all || typeof all !== 'object' || Array.isArray(all)) all = {};
        var cur = (all[id] && typeof all[id] === 'object' && !Array.isArray(all[id])) ? all[id] : {};
        if (patch === undefined) return JSON.parse(JSON.stringify(cur));
        if (!patch || typeof patch !== 'object' || Array.isArray(patch)) return { ok: false, error: 'patch must be an object' };
        var next = JSON.parse(JSON.stringify(cur));
        for (var k in patch) {
            if (!_own(patch, k) || !/^[a-zA-Z][a-zA-Z0-9_]{0,31}$/.test(k)) continue;
            var v = patch[k];
            if (v === null) { delete next[k]; continue; }
            if (k === 'tz' && !(typeof v === 'string' && /^[+-](0\d|1[0-4]):[0-5]\d$/.test(v))) return { ok: false, error: 'tz must be +hh:mm' };
            try { next[k] = JSON.parse(JSON.stringify(v)); } catch (e) { return { ok: false, error: 'not JSON' }; }
        }
        if (JSON.stringify(next).length > META_MAX) return { ok: false, error: 'meta too big' };
        if (Object.keys(next).length) all[id] = next; else delete all[id];
        var ok = Object.keys(all).length ? _set(META_KEY, JSON.stringify(all)) : (ls ? _del(ls, META_KEY) : true);
        return { ok: ok !== false, meta: JSON.parse(JSON.stringify(next)) };
    }

    // 6.3: an open entry is finished first; waiting cells of a running model are taken back and the new well says which
    function _left() { try { return G.WTS_ui && G.WTS_ui.settle ? G.WTS_ui.settle(true) : null; } catch (e) { return null; } }
    function switchTo(id) {
        if (String(id) === _readReg().active) return _switchTo(id);
        var left = _left(), r = _switchTo(id);
        if (left && r.ok) G.WTS_ui.done(left);
        return r;
    }
    function _switchTo(id) {
        if (!_I()) return { ok: false, error: 'unavailable' };
        var reg = _readReg(), ls = _ls();
        id = String(id);
        if (!_find(reg, id)) return { ok: false, error: 'no such well' };
        if (id === reg.active) return { ok: true, unchanged: true };
        if (_storeBusy()) return { ok: false, error: 'busy', message: _busyMsg() };
        var targetRaw = _blobRaw(id);
        var target = _parse(targetRaw) || {};
        if (!target.keys || typeof target.keys !== 'object') target.keys = {};
        if (!target.modules || typeof target.modules !== 'object') target.modules = {};
        var from = reg.active;
        var cur = _park(reg);
        if (!cur) return { ok: false, error: 'quota', message: _quotaMsg() };
        _cancelAutosave();
        _delBlob(id);
        _clearActive(ls);
        _resetMemory();
        var failed = _writeKeys(ls, target.keys);
        if (failed.length) {
            // Roll back: the target stays parked, the previous well comes back.
            _clearActive(ls);
            if (targetRaw != null) _writeBlob(id, targetRaw, true);
            _writeKeys(ls, cur.keys).forEach(function (k) { if (G.WTS_lsLost) G.WTS_lsLost.put(k, cur.keys[k]); });   // 6.3: kept for this session
            _delBlob(from);
            _resetMemory();
            _applyModules(cur.modules);
            _after('well-switch', from);
            return { ok: false, error: 'quota', message: 'Device storage is full — could not open that well. Nothing was lost.' };
        }
        reg.active = id;
        delete reg.virtual;
        _writeReg(reg);
        _applyModules(target.modules);
        _after('well-switch', id);
        return { ok: true, id: id };
    }

    function create(name, opts) {
        if (!_I()) return { ok: false, error: 'unavailable' };
        var left = _left();
        opts = opts || {};
        var reg = _readReg(), ls = _ls();
        if (_storeBusy()) return { ok: false, error: 'busy', message: _busyMsg() };
        var nm = _uniqueName(reg, name || ((opts.duplicate ? _find(reg, reg.active).name + ' copy' : 'Well ' + (reg.wells.length + 1))));
        // 5.5 H7: a duplicate keeps the source's place; a new well goes to the active well's pad (only when that is a pad)
        var src = _find(reg, reg.active), srcPlace = _place(reg, src);
        var par = opts.duplicate ? (srcPlace.pad || srcPlace.field ? src.parent : null) : (srcPlace.pad ? srcPlace.pad.id : null);
        var cur = _park(reg);
        if (!cur) return { ok: false, error: 'quota', message: _quotaMsg() };
        var id = _newId(reg), now = _nowISO();
        reg.wells.forEach(function (w) { if (!w.created) w.created = now; });
        _cancelAutosave();
        if (opts.duplicate) {
            var ci = _ciActive();
            ci.well = nm;
            _rawSet(ls, 'h2oil_client_info', JSON.stringify(ci));
            if (G.WTS_state && G.WTS_state.clientInfo && typeof G.WTS_state.clientInfo === 'object') G.WTS_state.clientInfo.wellName = nm;
        } else {
            _clearActive(ls);
            _resetMemory();
            var ciPrev = _ciOf(cur.keys.h2oil_client_info), keep = {};
            for (var k in ciPrev) if (_own(ciPrev, k) && !CI_OWN[k]) keep[k] = ciPrev[k];
            keep.well = nm;
            _rawSet(ls, 'h2oil_client_info', JSON.stringify(keep));
        }
        var nw = { id: id, name: nm, created: now, modified: now };
        if (par) nw.parent = par;
        reg.wells.push(nw);
        reg.active = id;
        delete reg.virtual;
        var wrote = _writeReg(reg);
        if (!wrote) _warn('[WTS_wells] could not write the well list');
        _after(opts.duplicate ? 'well-duplicate' : 'well-new', id);
        if (wrote) _journal(_wellText(nw) + (opts.duplicate ? ' duplicated from ' + _wellText(src) : ' created') + (par ? ' on ' + _nodeText(reg, _node(reg, par)) : ''));
        if (left) G.WTS_ui.done(left);
        return { ok: true, id: id, name: nm };
    }

    function rename(id, name) {
        var reg = _readReg();
        id = String(id || reg.active);
        var w = _find(reg, id);
        if (!w) return { ok: false, error: 'no such well' };
        var nm = _uniqueName(reg, name, id);
        if (!_cleanName(name)) return { ok: false, error: 'empty name' };
        var old = w.name, ls = _ls();
        w.name = nm;
        w.modified = _nowISO();
        delete reg.virtual;
        // Client & Well Info follows when it still shows the old name.
        if (id === reg.active) {
            try { if (G.WTS_pageAutosave && G.WTS_pageAutosave.flush) G.WTS_pageAutosave.flush(); } catch (e) {}
            var ci = _ciActive();
            if (!ci.well || ci.well === old) {
                ci.well = nm;
                _set('h2oil_client_info', JSON.stringify(ci));
                var pg = G.WTS_pageAutosave && G.WTS_pageAutosave.page ? G.WTS_pageAutosave.page() : null;
                if (pg === 'clientinfo' || pg === 'wells') _I() && _I().rerender();
            }
        } else {
            var b = _blob(id);
            if (b) {
                var bci = _ciOf(b.keys.h2oil_client_info);
                if (!bci.well || bci.well === old) { bci.well = nm; b.keys.h2oil_client_info = JSON.stringify(bci); _writeBlob(id, JSON.stringify(b), false); }
            }
        }
        var wrote = _writeReg(reg);
        _emit('wts:well-changed', { id: reg.active, list: list(), action: 'rename' });
        if (wrote && nm !== old) _journal("Well '" + _an(old) + "' (" + id + ") renamed to '" + _an(nm) + "'");
        return { ok: true, id: id, name: nm };
    }

    function remove(id) {
        if (!_I()) return { ok: false, error: 'unavailable' };
        var reg = _readReg();
        id = String(id || reg.active);
        if (!_find(reg, id)) return { ok: false, error: 'no such well' };
        if (reg.wells.length < 2) return { ok: false, error: 'last well', message: 'A project always has at least one well. Use New project (▾ beside Save) to clear it.' };
        var gone = _find(reg, id), goneText = _wellText(gone), gonePlace = gone.parent && _node(reg, gone.parent) ? _nodeText(reg, _node(reg, gone.parent)) : '';
        if (_storeBusy()) return { ok: false, error: 'busy', message: _busyMsg() };
        if (id === reg.active) {
            var idx = 0;
            for (var i = 0; i < reg.wells.length; i++) if (reg.wells[i].id === id) idx = i;
            var next = reg.wells[idx === 0 ? 1 : idx - 1].id;
            var sw = switchTo(next);
            if (!sw.ok) return sw;
            reg = _readReg();
        }
        _delBlob(id);
        var S0 = _S();
        if (S0) { try { S0.remove('prism/' + id); S0.remove('testlog/' + id); } catch (e) {} }
        try {   // 5.0: its metadata goes with it (an id can be reused by the next create)
            var mAll = _parse(_ls().getItem(META_KEY));
            if (mAll && typeof mAll === 'object' && _own(mAll, id)) {
                delete mAll[id];
                if (Object.keys(mAll).length) _set(META_KEY, JSON.stringify(mAll)); else _del(_ls(), META_KEY);
            }
        } catch (e) {}
        reg.wells = reg.wells.filter(function (w) { return w.id !== id; });
        var wrote = _writeReg(reg);
        _emit('wts:well-changed', { id: reg.active, list: list(), action: 'remove' });
        if (wrote) _journal(goneText + ' deleted' + (gonePlace ? ' (was on ' + gonePlace + ')' : ''));
        if (G.WTS_pageAutosave && G.WTS_pageAutosave.page && G.WTS_pageAutosave.page() === 'wells') _I().rerender();
        return { ok: true, id: id, active: reg.active };
    }

    // Keys holding one page's inputs: the universal autosave record plus the
    // legacy per-calculator lists of that page (one table, in 29-project-save.js).
    var NO_COPY = { home: 1, wells: 1, releasenotes: 1, gaevents: 1, privacy: 1, account: 1 };
    function _isPrismRoute(r) { return r === 'prism' || r === 'dca' || r === 'pta'; }
    function _pageKeyMatch(route, k) { var I = _I(); return !!(I && I.pageKeyMatch && I.pageKeyMatch(route, k)); }
    function copyPage(fromId, route) {
        if (!_I()) return { ok: false, error: 'unavailable' };
        var reg = _readReg(), ls = _ls();
        route = String(route || (G.WTS_pageAutosave && G.WTS_pageAutosave.page ? G.WTS_pageAutosave.page() : '') || '');
        if (!route || NO_COPY[route]) return { ok: false, error: 'no inputs on this page' };
        if (!_find(reg, fromId) || fromId === reg.active) return { ok: false, error: 'choose another well' };
        if (_storeBusy()) return { ok: false, error: 'busy', message: _busyMsg() };
        var b = _blob(fromId);
        if (!b) return { ok: false, error: 'that well has no saved inputs' };
        _cancelAutosave();
        var copied = [];
        if (route === 'clientinfo') {
            var src = _ciOf(b.keys.h2oil_client_info), dst = _ciActive();
            for (var k in src) if (_own(src, k) && k !== 'well') dst[k] = src[k];
            if (_set('h2oil_client_info', JSON.stringify(dst))) copied.push('h2oil_client_info');
        } else if (_isPrismRoute(route)) {
            var pv = _parse(b.keys.wts_prism_pvt) || b.modules.pvt;
            var M = _I().modules();
            if (pv && typeof pv === 'object' && M.pvt) {
                M.pvt.write(pv);
                _persistPrism();
                copied.push('wts_prism_pvt');
                try { _I().prismSync('well-copy'); } catch (e) {}
            }
        } else {
            for (var key in b.keys) {
                if (!_own(b.keys, key) || !_pageKeyMatch(route, key) || !_isWellKey(key)) continue;
                if (_set(key, b.keys[key])) copied.push(key);
            }
        }
        if (copied.length) {
            var fw = _find(reg, fromId), tw = _find(reg, reg.active);
            _journal("Inputs of page '" + _an(route) + "' copied from " + _wellText(fw) + ' into ' + _wellText(tw));
            _emit('wts:well-changed', { id: reg.active, list: list(), action: 'copy' });
            _I().rerender();
        }
        return { ok: copied.length > 0, copied: copied, error: copied.length ? null : 'that well has no inputs for this page' };
    }

    // ───────────────────────────────────────────────────────────────
    // Project-file module `wells`
    // ───────────────────────────────────────────────────────────────
    var _loadWarnings = [];
    // Open / New: the previous project's wells, and its per-well store data, go (5.0: well/, prism/, snap/, testlog/ too).
    function _removeWellsKeys(ls) {
        _keys(ls).forEach(function (k) { if (k === REG_KEY || k.indexOf(BLOB_PREFIX) === 0) _del(ls, k); });
        var S = _S();
        if (S && typeof S.clear === 'function') { try { S.clear(STORE_AREAS); } catch (e) {} }
    }
    function _registerModule() {
        if (!G.WTS_project || typeof G.WTS_project.registerModule !== 'function') return;
        G.WTS_project.registerModule('wells', {
            read: function () {
                var ls = _ls();
                if (!ls || ls.getItem(REG_KEY) == null) return null;       // single well: nothing extra
                // parked wells in IndexedDB but the mirror not loaded: refuse rather than save a project without them
                // (_buildPayload checks first and throws STORE_LOADING; this is the second guard)
                if (_storeBusy()) throw new Error('STORE_LOADING');
                var reg = _readReg();
                if (reg.virtual) return null;
                var out = { v: 1, active: reg.active, wells: reg.wells.map(function (w) {
                    var e = { id: w.id, name: w.name, created: w.created, modified: w.modified,
                             data: w.id === reg.active ? null : _blob(w.id) };
                    if (w.parent) e.parent = w.parent;   // 5.5 H2: only when set
                    return e;
                }) };
                if (reg.tree) out.tree = _cleanTree(reg.tree);
                return out;
            },
            write: function (state) {
                var ls = _ls();
                if (!ls) return;
                _removeWellsKeys(ls);
                _lastCache = null;
                _loadWarnings = [];
                if (state === null || !state || typeof state !== 'object' || !Array.isArray(state.wells)) return;
                var wells = [], seen = {};
                state.wells.forEach(function (w) {
                    if (!w || !ID_RE.test(String(w.id)) || seen[w.id]) return;
                    seen[w.id] = 1;
                    var e = { id: String(w.id), name: _cleanName(w.name) || String(w.id),
                                 created: typeof w.created === 'string' ? w.created : null,
                                 modified: typeof w.modified === 'string' ? w.modified : null, data: w.data };
                    if (typeof w.parent === 'string' && NODE_RE.test(w.parent)) e.parent = w.parent;   // 5.5 H2
                    wells.push(e);
                });
                if (!wells.length) return;
                var act = seen[state.active] ? String(state.active) : wells[0].id;
                var keepWells = [];
                wells.forEach(function (w) {
                    if (w.id !== act) {
                        var d = (w.data && typeof w.data === 'object') ? w.data : { v: 1, keys: {}, modules: {} };
                        // Plain write: a quota eviction here would mix report snapshots of two sessions.
                        if (!_writeBlob(w.id, JSON.stringify(d), true)) { _loadWarnings.push(w.name); return; }
                    }
                    keepWells.push(_regEntry(w));
                });
                if (_loadWarnings.length) _warn('[WTS_wells] storage full — not loaded: ' + _loadWarnings.join(', '));
                var newReg = { active: act, wells: keepWells }, t = _cleanTree(state.tree);
                if (t) newReg.tree = t;
                // 5.5 H3: a parent that names no node reads as unassigned and is reported; it is kept until the next user change
                keepWells.forEach(function (w) {
                    if (w.parent && !_node(newReg, w.parent)) _loadWarnings.push(w.name + ': field / pad ' + w.parent + ' not found — shown as unassigned');
                });
                _writeReg(newReg);
            }
        });
    }
    _registerModule();

    // ───────────────────────────────────────────────────────────────
    // Read-only snapshot (P5a)
    // ───────────────────────────────────────────────────────────────
    var CSP = "default-src 'none'; img-src data:; style-src 'unsafe-inline'; font-src data:; base-uri 'none'; form-action 'none'";
    // Static HTML only: no scripts, event handlers, forms, frames or
    // script URLs; a Content-Security-Policy that forbids scripts anyway.
    function sanitize(html) {
        var s = String(html == null ? '' : html);
        s = s.replace(/<script\b[\s\S]*?<\/script\s*>/gi, '').replace(/<\/?script\b[^>]*>/gi, '');
        s = s.replace(/<(iframe|object|embed|form|textarea|select|button|noscript|template)\b[\s\S]*?<\/\1\s*>/gi, '');
        s = s.replace(/<\/?(iframe|object|embed|form|input|button|textarea|select|option|base|link|meta|noscript|template|frame|frameset|applet)\b[^>]*>/gi, '');
        s = s.replace(/<[a-zA-Z][^>]*>/g, function (tag) {
            return tag
                .replace(/\s(on[a-z]+|srcdoc|formaction)\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '')
                .replace(/\s(href|src|xlink:href|action|background|poster)\s*=\s*("|')\s*(?:javascript|vbscript|data:(?!image\/(?:png|jpe?g|gif|webp)))[^"']*\2/gi, '')
                .replace(/\s(href|src|xlink:href)\s*=\s*(?:javascript|vbscript):[^\s>]*/gi, '');
        });
        return s;
    }
    function _stamp() {
        var d = new Date(), p = function (n) { return (n < 10 ? '0' : '') + n; };
        return d.getFullYear() + p(d.getMonth() + 1) + p(d.getDate()) + '-' + p(d.getHours()) + p(d.getMinutes());
    }
    function _wrapDoc(title, bodyHtml, sub) {
        if (typeof G.buildReportHTML === 'function') {
            try { return G.buildReportHTML(title, bodyHtml, sub); } catch (e) { _warn('[WTS_snapshot] report builder failed', e); }
        }
        return '<!DOCTYPE html><html><head><title>' + _esc(title) + '</title><style>body{font-family:Arial,sans-serif;color:#1f2328;max-width:860px;margin:0 auto;padding:24px}' +
               'table{border-collapse:collapse;width:100%}th,td{border:1px solid #d0d7de;padding:5px 8px;text-align:left}</style></head><body><h1>' +
               _esc(title) + '</h1><p>' + _esc(sub || '') + '</p>' + bodyHtml + '</body></html>';
    }
    function _wellsBody() {
        var t = table(), X = G.WTS_reportTable, head = ['Result'].concat(t.wells.map(function (w) { return w.name + (w.active ? ' (active)' : ''); })),
            rows = (t.groups ? [['Field / pad'].concat(t.groups)] : []).concat(t.rows.map(function (r, i) { return [r.label].concat(t.cells[i]); }), [['Rate source'].concat(t.rateSource)]);
        // 6.5: the shared table of the reports: one column per well, so many wells are printed in parts that fit the paper
        var tbl = X && X.html ? X.html({ head: head, rows: rows.map(function (r) { return r.map(function (c, k) { return { t: c, b: k === 0 }; }); }) })
            : '<div class="rp-tblwrap"><table class="rp-tbl"><thead><tr>' + head.map(function (c) { return '<th>' + _esc(c) + '</th>'; }).join('') + '</tr></thead><tbody>' +
              rows.map(function (r) { return '<tr>' + r.map(function (c, k) { return '<td' + (k ? '' : ' class="b"') + '>' + _esc(c) + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table></div>';
        var h = '<section class="rp-sec rp-out"><h2>Key results per well</h2>' + tbl + '</section>';
        h += '<div class="rp-note n-blue"><b>Notes</b>Each value is the last calculation saved for that well (Gas Deliverability, Oil IPR, PRiSM last fit, ' +
             'Oil &amp; Gas Rate / Separator QC / AGA-3, Flare Emissions, H₂S ROE, Well Kill). “—” = not calculated for that well.</div>';
        return { html: h, n: t.wells.length };
    }
    function build(kind) {
        kind = kind || 'job';
        var parts = null, name;
        var ci = _ciActive();
        var R = G.WTS_reportParts || {};
        if (kind === 'wells') {
            var wb = _wellsBody();
            var who = [ci.client, ci.field].filter(Boolean).join(' · ');
            parts = { title: 'Well Comparison', html: wb.html, subtitle: (who ? who + ' · ' : '') + wb.n + ' well' + (wb.n === 1 ? '' : 's') };
            name = (ci.field || ci.client || 'project') + '-wells';
        } else if (kind === 'page') {
            parts = (typeof R.page === 'function') ? R.page() : null;
            name = (ci.well || 'well') + '-' + (parts ? parts.title : 'page');
        } else {
            // the job report of the default template; when that template has nothing captured (it lists other
            // calculators) fall back to every captured calculator, then to the page on screen — so "Job report"
            // exports whenever there are results to show
            parts = (typeof R.job === 'function') ? R.job() : null;
            if (!parts && typeof R.job === 'function') parts = R.job({ template: 'all' });
            if (!parts && typeof R.page === 'function') parts = R.page();
            name = (ci.well || 'well') + '-report';
        }
        if (!parts || !parts.html) return null;
        var doc = sanitize(_wrapDoc(parts.title, parts.html, parts.subtitle));
        var head = '<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">' +
                   '<meta http-equiv="Content-Security-Policy" content="' + CSP + '">' +
                   '<meta name="generator" content="H2Oil Well Testing Suite — read-only snapshot">';
        doc = /<head[^>]*>/i.test(doc) ? doc.replace(/<head[^>]*>/i, function (m) { return m + head; }) : '<head>' + head + '</head>' + doc;
        var banner = '<div style="margin:0 0 14px;padding:8px 12px;border:1px solid #d0d7de;border-radius:8px;background:#f6f8fa;color:#57606a;font-size:12px">' +
                     'Read-only snapshot · ' + _esc(new Date().toLocaleString()) + ' · values are fixed and cannot be edited.</div>';
        doc = /<body[^>]*>/i.test(doc) ? doc.replace(/<body[^>]*>/i, function (m) { return m + banner; }) : doc + banner;
        var fname = String(name).replace(/[\\\/:*?"<>|\u0000-\u001f]+/g, '-').replace(/\s+/g, ' ').trim().substring(0, 80) || 'snapshot';
        return { filename: fname + '-snapshot-' + _stamp() + '.html', html: doc, kind: kind, title: parts.title };
    }
    function _download(filename, text) {
        if (!_hasDoc) return false;
        try {
            var blob = (typeof G.Blob === 'function') ? new G.Blob([text], { type: 'text/html' }) : null;
            var url = (blob && G.URL && typeof G.URL.createObjectURL === 'function') ? G.URL.createObjectURL(blob) : null;
            var a = document.createElement('a');
            a.href = url || ('data:text/html;charset=utf-8,' + encodeURIComponent(text));
            a.download = filename;
            a.style.display = 'none';
            document.body.appendChild(a);
            a.click();
            try { document.body.removeChild(a); } catch (e) {}
            return true;
        } catch (e) { _warn('[WTS_snapshot] download failed', e); return false; }
    }
    // Delivery: iOS share sheet (ios-bridge.js window.iosSaveFile) or a download.
    function share(kind) {
        var P = G.Promise;
        var snap = build(kind);
        if (!snap) return P.resolve({ ok: false, error: 'nothing to export' });
        if (typeof G.iosSaveFile === 'function') {
            return P.resolve().then(function () { return G.iosSaveFile(snap.filename, snap.html, false); })
                .then(function (ok) {
                    if (ok === 'cancelled') return { ok: false, cancelled: true };   // the share sheet was closed
                    if (ok === false) return { ok: _download(snap.filename, snap.html), method: 'download', filename: snap.filename };
                    return { ok: true, method: 'share', filename: snap.filename };
                }, function () { return { ok: _download(snap.filename, snap.html), method: 'download', filename: snap.filename }; });
        }
        return P.resolve({ ok: _download(snap.filename, snap.html), method: 'download', filename: snap.filename });
    }

    // ───────────────────────────────────────────────────────────────
    // Comparison page (route 'wells')
    // ───────────────────────────────────────────────────────────────
    // 5.5 (lane L2): the "Fields and pads" card. rp-skip: it is a management card, so the page report / Quick Report of a flat project
    // stay as in 5.3; the grouping reaches reports through the Field / pad header row of the Key results table.
    function _treeCardHtml() {
        var reg = _readReg(), t = tree(), nodes = reg.tree ? reg.tree.nodes : [];
        var opts = function (sel) {
            var o = '<option value=""' + (sel ? '' : ' selected') + '>Unassigned</option>';
            t.fields.forEach(function (f) {
                o += '<option value="' + _esc(f.id) + '"' + (sel === f.id ? ' selected' : '') + '>' + _esc(f.name) + '</option>';
                f.pads.forEach(function (p) { o += '<option value="' + _esc(p.id) + '"' + (sel === p.id ? ' selected' : '') + '>' + _esc(f.name + ' · ' + p.name) + '</option>'; });
            });
            t.pads.forEach(function (p) { o += '<option value="' + _esc(p.id) + '"' + (sel === p.id ? ' selected' : '') + '>' + _esc(p.name) + '</option>'; });
            return o;
        };
        var wellRow = function (id) {
            var w = _find(reg, id);
            if (!w) return '';
            var at = (w.parent && _node(reg, w.parent)) ? w.parent : '';
            return '<li><span>' + _esc(w.name) + (id === reg.active ? ' ✓' : '') + '</span> <label class="muted">move to ' +
                '<select data-mw-move="' + _esc(id) + '" aria-label="Move ' + _esc(w.name) + ' to">' + opts(at) + '</select></label></li>';
        };
        var nodeBtns = function (id) {
            return ' <button type="button" class="wts-b" data-mw-tree="ren" data-node="' + _esc(id) + '">Rename</button>' +
                   ' <button type="button" class="wts-b" data-mw-tree="del" data-node="' + _esc(id) + '">Remove</button>';
        };
        var list = function (ids) { return ids.length ? '<ul class="mw-tree-wells">' + ids.map(wellRow).join('') + '</ul>' : ''; };
        var h = '<div class="card rp-skip" id="mw_tree_card" data-wts-pane="tree" data-help="tree"><div class="card-title wts-vh">Fields and pads</div>';
        h += '<div class="mw-tools"><button type="button" class="wts-b" data-mw-tree="addf">Add field</button><button type="button" class="wts-b" data-mw-tree="addp">Add pad</button>' +
             '<label>in <select data-mw-pad-field="1" aria-label="Field of the new pad"><option value="">(no field)</option>' +
             t.fields.map(function (f) { return '<option value="' + _esc(f.id) + '">' + _esc(f.name) + '</option>'; }).join('') + '</select></label><span class="wts-sp"></span>' +
             '<button type="button" class="wts-b" data-mw-tree="group">Group by Client &amp; Well Info field</button></div>' +
             '<div id="mw_tree_msg" role="status"></div>';
        if (!nodes.length) h += '<div class="muted">No fields or pads yet: every well is in one flat list. Add a field, or group the wells by the field typed in Client &amp; Well Info.</div>';
        h += '<div id="mw_tree">';
        t.fields.forEach(function (f) {
            h += '<div class="mw-tree-node" data-node-id="' + _esc(f.id) + '"><div class="mw-tree-h"><b>' + _esc(f.name) + '</b> <span class="muted" title="' + _esc(f.id) + '">field</span>' + nodeBtns(f.id) + '</div>' + list(f.wells);
            f.pads.forEach(function (p) {
                h += '<div class="mw-tree-node" data-node-id="' + _esc(p.id) + '" style="margin-left:18px"><div class="mw-tree-h"><b>' + _esc(p.name) + '</b> <span class="muted" title="' + _esc(p.id) + '">pad</span>' + nodeBtns(p.id) + '</div>' + list(p.wells) + '</div>';
            });
            h += '</div>';
        });
        t.pads.forEach(function (p) {
            h += '<div class="mw-tree-node" data-node-id="' + _esc(p.id) + '"><div class="mw-tree-h"><b>' + _esc(p.name) + '</b> <span class="muted" title="' + _esc(p.id) + '">pad, no field</span>' + nodeBtns(p.id) + '</div>' + list(p.wells) + '</div>';
        });
        if (nodes.length && t.unassigned.length) h += '<div class="mw-tree-node"><b>Other wells</b>' + list(t.unassigned) + '</div>';
        else if (!nodes.length && reg.wells.length > 1) h += '<div class="mw-tree-node">' + list(t.unassigned) + '</div>';
        h += '</div>' + _fold('What fields and pads do', '<div class="mw-note">Fields and pads group wells for the well list and the comparison table; ' +
             'every change is a journal entry. Removing a pad moves its wells to its field; removing a field leaves its wells unassigned. ' +
             'Older versions open these projects with every well and its data but drop the grouping once they change or switch wells.</div>') + '</div>';
        return h;
    }
    function _treeDone(body, r, okText, back) {
        if (r && r.ok && !r.unchanged) renderPage(body);
        // the card is drawn again: the focus goes to the new field, else to the control that was used, else to Add field
        var root = _hasDoc ? document.getElementById('mw_root') : null, a = _hasDoc ? document.activeElement : null, e = null;
        if (root && root.querySelector && back && (!a || a === document.body || a.isConnected === false)) { back.concat(['[data-mw-tree="addf"]']).some(function (q) { return q && (e = root.querySelector(q)); }); if (e && e.focus) e.focus({ preventScroll: false }); }
        var m = _hasDoc ? document.getElementById('mw_tree_msg') : null;
        if (m) m.textContent = r && r.ok ? (okText || '') : (r ? (r.message || ({ name: 'Enter a name.', parent: 'Choose a field.', 'too many': 'Too many fields or pads (50 fields, 200 pads).' }[r.error] || r.error)) : '');
    }
    function _onTree(body, b) {
        var act = b.getAttribute('data-mw-tree'), id = b.getAttribute('data-node'), r = null, nm;
        var reg = _readReg(), nd = id ? _node(reg, id) : null;
        if (act === 'addf') { nm = _ask('Name of the new field:', ''); if (nm == null) return; r = addNode('field', nm); _treeDone(body, r, r.ok ? 'Field added.' : null, [r.id && '[data-mw-tree="ren"][data-node="' + r.id + '"]']); }
        else if (act === 'addp') {
            var card = _hasDoc ? document.getElementById('mw_tree_card') : null, fs = card ? card.querySelector('[data-mw-pad-field]') : null;   // no id: the help page-control check (integrator documents the card)
            nm = _ask('Name of the new pad:', ''); if (nm == null) return;
            r = addNode('pad', nm, fs && fs.value ? fs.value : null); _treeDone(body, r, r.ok ? 'Pad added.' : null, [r.id && '[data-mw-tree="ren"][data-node="' + r.id + '"]']);
        } else if (act === 'ren' && nd) { nm = _ask('Rename ' + nd.kind + ':', nd.name); if (nm == null) return; r = renameNode(id, nm); _treeDone(body, r, 'Renamed.', ['[data-mw-tree="ren"][data-node="' + id + '"]']); }
        else if (act === 'del' && nd) {
            if (typeof G.confirm === 'function' && !G.confirm('Remove ' + nd.kind + ' "' + nd.name + '"? Its wells are kept (moved up a level).')) return;
            r = removeNode(id); _treeDone(body, r, r.ok ? 'Removed; ' + r.moved + ' well' + (r.moved === 1 ? '' : 's') + ' moved up.' : null, []);
        } else if (act === 'group') {
            r = groupByClientField();
            _treeDone(body, r.ok && !r.moved ? { ok: true, unchanged: true } : r, r.ok ? (r.moved ? r.moved + ' well' + (r.moved === 1 ? '' : 's') + ' grouped into ' + r.created.length + ' new field' + (r.created.length === 1 ? '' : 's') + '.' : 'No unassigned well has a field in Client & Well Info.') : null, ['[data-mw-tree="group"]']);
        }
    }
    function _fold(title, html) { return '<section class="wts-fold"><button type="button" class="wts-fold-b"><span class="wts-fold-t">' + title + '</span><span class="wts-fold-v"></span></button><div class="wts-fold-p">' + html + '</div></section>'; }
    var PCSS = '.mw .card{margin:0 0 8px;padding:8px 12px 10px}.mw .mw-wrap{overflow:auto;max-width:100%}.main:not([data-w=s]) .mw .mw-wrap{max-height:max(200px,calc(var(--wts-room,600px) - 126px))}.mw #mw_table{border-collapse:separate;border-spacing:0}.mw #mw_table th{position:sticky;top:0;z-index:1;background:var(--bg2);text-transform:none;font-size:12.5px;letter-spacing:0;padding:0 14px 0 8px;height:28px;white-space:nowrap}.mw #mw_table td{padding:3px 14px 3px 8px;height:20px;white-space:nowrap}' +
        '.mw #mw_table :is(th,td):first-child{position:sticky;left:0;z-index:1;background:var(--bg3)}.mw #mw_table th:first-child{z-index:2}.mw #mw_table .is-active{background:var(--bg4)}.mw [data-mw-open]{display:inline-flex;align-items:center;min-height:24px;color:var(--blue);cursor:pointer;border-radius:4px}.mw [data-mw-open]:hover{text-decoration:underline}.mw [data-mw-open]:focus-visible{outline:2px solid var(--focus)}' +
        // a row without a value takes no height on the screen; it stands in the table, so the report and the snapshot print it as before
        '.mw #mw_table.is-short tr.is-none>td{height:0;padding:0;border:0;font-size:0;line-height:0;overflow:hidden}.mw .mw-none{margin:6px 0 0;border:0;background:none}.mw .mw-none>button{padding:0 8px;min-height:28px}.mw .mw-empty{font-size:13px;line-height:1.5;color:var(--text2);padding:6px 8px 8px}' +
        '.main:is([data-w=xl],[data-w=l]) .mw #bt_card .wts-out{max-height:max(260px,calc(var(--wts-room,600px) - 30px));overflow:auto}.mw .mw-foot>.wts-fold{margin:0}.mw .mw-foot{padding:0!important;border:0;background:none}.mw .mw-foot .wts-fold-p>div,.mw .mw-note{font-size:12px;line-height:1.5;color:var(--text2);max-width:110ch}' +
        '.mw .mw-hint{padding:2px 8px 0}.mw .muted{font-size:12px;color:var(--text2)}.mw .mw-tools{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin:0 0 6px}.mw .mw-tools label{display:inline-flex;align-items:center;gap:6px;margin:0;font-size:12px;text-transform:none;letter-spacing:0;font-weight:400}.mw select{height:28px;padding:0 6px;border:1px solid var(--border);border-radius:6px;background:var(--bg0);color:var(--text);font:inherit;font-size:12.5px;max-width:220px}' +
        '.mw #mw_tree{columns:2 420px;column-gap:10px;margin:0 0 6px}.mw .mw-tree-node{break-inside:avoid;margin:0 0 8px;padding:6px 10px;border:1px solid var(--border);border-radius:6px}.mw .mw-tree-node>b{font-size:13px}.mw .mw-tree-h{display:flex;align-items:center;gap:6px;font-size:13px}.mw .mw-tree-h>.muted{margin-right:auto}.mw .mw-tree-h>.wts-b{height:26px;padding:0 8px;font-size:11.5px}.mw .mw-tree-wells{list-style:none;margin:4px 0 0;padding:0}.mw .mw-tree-wells li{display:flex;align-items:center;gap:8px;min-height:30px}.mw .mw-tree-wells li>span{flex:1 1 0;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:13px}.mw .mw-tree-wells label{display:inline-flex;align-items:center;gap:6px;margin:0;text-transform:none;letter-spacing:0;font-weight:400;font-size:12px}.mw #mw_tree_msg{font-size:12.5px;color:var(--text)}.mw #mw_tree_msg:not(:empty){margin:0 0 6px}' +
        '@media (pointer:coarse){.mw select,.mw .mw-tree-h>.wts-b,.mw .mw-none>button{height:36px}.mw select{font-size:16px}.mw #mw_table th,.mw [data-mw-open]{height:36px}.mw .mw-tree-wells li{min-height:42px}}';
    function _pageCss() { if (!_hasDoc || document.getElementById('wts-mwp-css') || !document.head || !document.createElement) return; var st = document.createElement('style'); st.id = 'wts-mwp-css'; st.textContent = PCSS; document.head.appendChild(st); }
    // 6.6 (docs/UI-PLAN.md 5.3): three tabs, Compare, Fields and pads, Batch run (cards of other modules); "+ Well" and "Share snapshot" in the tool row.
    // The name of a well in the head of the table opens it. Results without a value in any well take no room until they are asked for.
    function renderPage(body) {
        if (!body) return; _pageCss();
        var byId = function (id) { return _hasDoc ? document.getElementById(id) : null; };
        if (byId('pgTitle')) byId('pgTitle').textContent = 'Well Comparison';
        if (byId('pgSub')) byId('pgSub').textContent = 'Key results of every well in this project';
        var t = table(), has = function (c) { return c != null && c !== '' && c !== '—'; }, none = [], all = t.rows.length + 1;
        var row = function (key, label, c) { var no = !c.some(has); if (no) none.push(label); return '<tr data-row="' + key + '"' + (no ? ' class="is-none"' : '') + '><td>' + _esc(label) + '</td>' + c.map(function (x) { return '<td>' + _esc(x) + '</td>'; }).join('') + '</tr>'; };
        var rows = t.rows.map(function (r, i) { return row(r.key, r.label, t.cells[i]); }).join('') + row('src', 'Rate source', t.rateSource);
        var h = '<div id="mw_root" class="mw" data-no-persist="1" data-help="compare"><div class="wts-top"><div class="wts-bar"><span class="is-soft rp-skip" id="mw_msg" role="status"></span><span class="wts-sp"></span>' +
             '<button type="button" class="wts-b" data-mw-act="snap" title="This table as a read-only page (.html) to send">Share snapshot</button><button type="button" class="wts-b wts-b--main" data-mw-act="new">+ Well</button></div></div><div class="wts-body">';
        h += '<div class="card" data-wts-pane="compare" data-help="compare"><div class="card-title wts-vh">Key results per well</div>' +
             (none.length === all ? '<div class="mw-empty rp-skip">No result yet in any well. Open a calculator page and work something out: its key results stand here, one column per well.</div>' : '') +
             '<div class="mw-wrap"><table class="dtable is-short" id="mw_table" data-no-stack><thead><tr><th>Result</th>' +
             t.wells.map(function (w) { return w.active ? '<th class="is-active" title="The well that is open">' + _esc(w.name) + ' ✓</th>' : '<th><span role="link" tabindex="0" data-mw-open="' + _esc(w.id) + '" title="Open ' + _esc(w.name) + '">' + _esc(w.name) + '</span></th>'; }).join('') + '</tr></thead><tbody>' +
             // 5.5: the first body row (the report walker keeps body rows; the column heads stay the well names)
             (t.groups ? '<tr data-row="group"><td>Field / pad</td>' + t.groups.map(function (g) { return '<td>' + _esc(g) + '</td>'; }).join('') + '</tr>' : '') + rows + '</tbody></table></div>' +
             (none.length ? '<div class="wts-fold mw-none rp-skip"><button type="button" class="wts-fold-b" id="mw_none" aria-expanded="false" data-rp-nosnap title="' + _esc(none.join(', ')) + '"><span class="wts-fold-t">' + none.length + (none.length === 1 ? ' result' : ' results') + ' without a value</span></button></div>' : '') + (t.wells.length > 1 ? '<div class="muted mw-hint rp-skip">The name of a well at the top of its column opens that well.</div>' : '') + '</div>';
        h += _treeCardHtml();
        h += '<div class="card mw-foot" data-wts-pane="compare">' + _fold('Where the values come from', '<div><b>Notes</b> ✓ marks the active well. Values are each well\'s last saved calculation — ' +
             'open a well and its calculator page to refresh them. The active well\'s values update as you calculate. ' +
             'k and skin come from the PRiSM last fit; rates from Oil &amp; Gas Rate, else Separator QC, else AGA-3. ' +
             '“Share snapshot” saves this table as a read-only HTML file (no scripts).</div>') + '</div>';
        h += '</div></div>';
        body.innerHTML = h;
        var root = byId('mw_root'), done = function (s) { var m = byId('mw_msg'); if (m) m.textContent = s; };
        if (!root || !root.addEventListener) return;
        var openWell = function (id) { var r = switchTo(id); if (!r.ok) done(r.message || r.error); };
        root.addEventListener('click', function (e) {
            var o = e.target && e.target.closest ? e.target.closest('[data-mw-open]') : null; if (o) { openWell(o.getAttribute('data-mw-open')); return; }
            var b = e.target && e.target.closest ? e.target.closest('button') : null;
            if (!b) return;
            var act = b.getAttribute('data-mw-act');
            if (b.id === 'mw_none') { var on = b.getAttribute('aria-expanded') !== 'true'; b.setAttribute('aria-expanded', on ? 'true' : 'false'); byId('mw_table').classList.toggle('is-short', !on); }
            else if (act === 'new') _uiNew();
            else if (act === 'snap') share('wells').then(function (r) { done(r.ok ? 'Snapshot saved: ' + r.filename : r.cancelled ? '' : 'Snapshot failed.'); });
            else if (b.hasAttribute('data-mw-tree')) _onTree(body, b);
        });
        root.addEventListener('keydown', function (e) { var o = (e.key === 'Enter' || e.key === ' ') && e.target.getAttribute ? e.target.getAttribute('data-mw-open') : null; if (o) { e.preventDefault(); openWell(o); } });
        root.addEventListener('change', function (e) {   // 5.5: move selects of the Fields and pads card
            var sl = e.target;
            if (!sl || !sl.getAttribute || !sl.getAttribute('data-mw-move')) return;
            var id = sl.getAttribute('data-mw-move'), r = move(id, sl.value || null);
            _treeDone(body, r, r.ok ? 'Moved.' : null, ['[data-mw-move="' + id + '"]']);
        });
        // 5.5 Wave 0: extension cards (G.WTS_wellsPageExt), each in its own container after the built-in cards, in ascending `order`. 6.6: the tab of each is its
        // `pane` ('compare', 'tree'), without one it is Batch run, the only card of that kind until now.
        var host = root.querySelector ? root.querySelector('.wts-body') || root : root, more = 0;
        (Array.isArray(G.WTS_wellsPageExt) ? G.WTS_wellsPageExt.slice() : []).filter(function (x) { return x && typeof x.render === 'function'; })
            .sort(function (x, y) { return (+x.order || 0) - (+y.order || 0); })
            .forEach(function (x) { var d = document.createElement('div'); d.setAttribute('data-mw-ext', String(x.id || '')); d.setAttribute('data-wts-pane', x.pane || 'batch'); d.setAttribute('data-help', x.pane || 'batch'); if (!x.pane) more++; host.appendChild(d); try { x.render(d); } catch (e) { _warn('[WTS_wells] page extension failed: ' + (x.id || '?'), e); } });
        var k = G.WTS_ui; if (!k || typeof G.WTS_panes !== 'function' || !root.querySelector || !root.querySelector('.wts-bar')) return;
        G.WTS_panes(root, { key: 'wells', host: root.querySelector('.wts-bar'), label: 'Well Comparison views', start: 'compare', tabs: [{ id: 'compare', label: 'Compare', title: 'Key results, one column per well', help: 'compare' }, { id: 'tree', label: 'Fields and pads', title: 'Group the wells', help: 'tree' }]
            .concat(more ? [{ id: 'batch', label: 'Batch run', title: 'Run a file of cases through the calculations', help: 'batch' }] : []) });
        Array.prototype.slice.call(root.querySelectorAll('section.wts-fold')).forEach(function (f, i) { k.fold(f, { key: 'wells_' + i }); }); k.layout();
    }

    // ───────────────────────────────────────────────────────────────
    // Header well switcher
    // ───────────────────────────────────────────────────────────────
    var CSS = '.wts-mw-menu select{max-width:min(160px,40vw);min-width:0;padding:3px 4px;background:var(--bg4,#21262d);color:var(--text,#e6edf3);' +
        'border:1px solid var(--border,#30363d);border-radius:4px;font-size:12px;font-family:inherit}' +
        '.wts-mw-menu button{min-height:34px;padding:0 10px;background:none;border:0;border-radius:5px;' +
        'color:var(--text,#e6edf3);font-size:13px;cursor:pointer;font-family:inherit;line-height:1.3}.wts-mw-menu button:focus-visible{background:var(--bg4,#21262d)}.wts-mw-menu button:disabled{opacity:.55;cursor:default}' +
        '@media (hover:hover){.wts-mw-menu button:not(:disabled):hover{background:var(--bg4,#21262d)}}@media (pointer:coarse){.wts-mw-menu button{min-height:40px}.wts-mw-menu select{font-size:16px;height:36px}}' +
        '.wts-mw-menu{position:fixed;left:8px;top:8px;z-index:10040;width:min(280px,calc(100vw - 32px));max-height:calc(100vh - 16px);overflow:auto;box-sizing:border-box;' +
        'background:var(--bg2,#161b22);border:1px solid var(--border,#30363d);border-radius:8px;padding:6px;display:flex;flex-direction:column;' +
        'box-shadow:0 12px 32px rgba(0,0,0,.5)}' +
        '.wts-mw-menu[hidden]{display:none}.wts-mw-menu button{text-align:left;width:100%}' +
        '.wts-mw-menu .wts-mw-sep{height:1px;background:var(--border,#30363d);margin:5px 0;flex:none}' +
        '.wts-mw-menu .wts-mw-row{display:flex;gap:4px;align-items:center;padding:4px 10px}.wts-mw-menu .wts-mw-row select{flex:1 1 0;max-width:none;height:32px;padding:0 6px;border-radius:6px}.wts-mw-menu .wts-mw-row button{width:auto;min-height:32px;border:1px solid var(--border,#30363d);border-radius:6px;background:var(--bg3,#1c2128)}' +
        '.wts-mw-menu .wts-mw-h{font-size:11px;color:var(--text3,#6e7681);padding:4px 10px 0}' +
        '.wts-mw-msg{font-size:11px;color:var(--text2,#8b949e);min-height:0;padding:0 10px}.wts-mw-msg:not(:empty){padding:4px 10px}' +
        '@media (max-width:600px){.wts-mw-menu{width:auto}}' +
        '@media (pointer:coarse){.wts-mw-menu .wts-mw-row button{min-height:40px}.wts-mw-menu .wts-mw-row select{height:40px}}';
    function _ensureCss() {
        if (!_hasDoc || document.getElementById('wts-mw-css')) return;
        try {
            var st = document.createElement('style');
            st.id = 'wts-mw-css';
            st.textContent = CSS;
            (document.head || document.body).appendChild(st);
        } catch (e) {}
    }
    var _host = null;
    function _optHtml(wells, sel) {
        return wells.map(function (w) {
            return '<option value="' + _esc(w.id) + '"' + (w.id === sel ? ' selected' : '') + '>' + _esc(w.name) + '</option>';
        }).join('');
    }
    // 5.5: one <optgroup> per field / pad ("Alpha", "Alpha · Pad 1", "Pad 2"), then "Other wells" — only when a field or pad exists.
    function _groupedOptHtml(reg) {
        if (!_hasNodes(reg)) return _optHtml(reg.wells, reg.active);
        var t = tree(), h = '', grp = function (label, ids) {
            var ws = ids.map(function (id) { return _find(reg, id); }).filter(Boolean);
            if (ws.length) h += '<optgroup label="' + _esc(label) + '">' + _optHtml(ws, reg.active) + '</optgroup>';
        };
        t.fields.forEach(function (f) { grp(f.name, f.wells); f.pads.forEach(function (p) { grp(f.name + ' · ' + p.name, p.wells); }); });
        t.pads.forEach(function (p) { grp(p.name, p.wells); });
        grp('Other wells', t.unassigned);
        return h;
    }
    function _paintSwitcher() {
        if (!_host || !_hasDoc) return;
        var reg = _readReg(), sel = _host.querySelector('#wts_well_select'), cp = _host.querySelector('#wts_well_copy_from');
        if (sel) {
            sel.innerHTML = _groupedOptHtml(reg); sel.value = reg.active;
            var o = sel.options && sel.options[sel.selectedIndex], g = o && o.parentNode && o.parentNode.label, mob = document.querySelector('.mob-well');   // the full name: tooltip, on the phone in the logo bar
            if (o) { sel.title = (g ? g + ' · ' : '') + o.text + ' (each well keeps its own inputs and results)'; if (mob) mob.textContent = o.text; }
        }
        if (cp) {
            var others = reg.wells.filter(function (w) { return w.id !== reg.active; });
            cp.innerHTML = others.length ? _optHtml(others, null) : '<option value="">(no other well)</option>';
            cp.disabled = !others.length;
        }
        var del = _host.querySelector('[data-mw="delete"]');
        if (del) del.disabled = reg.wells.length < 2;
    }
    function _say(t) { var m = _host && _host.querySelector('[data-role="mw-msg"]'); if (m) m.textContent = String(t || ''); }
    // Place the open menu in viewport coordinates under the switcher, clamped so it never runs
    // off screen or under the sidebar (it used to be right-aligned to the ⋯ button, so from a
    // header at the left edge it extended leftwards and was clipped by the page area).
    function _placeMenu() {
        var m = _host && _host.querySelector('#wts_well_menu');
        if (!m || m.hasAttribute('hidden') || typeof m.getBoundingClientRect !== 'function') return;
        var anchor = _host.querySelector('.wts-mw') || _host, r = anchor.getBoundingClientRect();
        var vw = G.innerWidth || (document.documentElement && document.documentElement.clientWidth) || 0;
        var vh = G.innerHeight || (document.documentElement && document.documentElement.clientHeight) || 0;
        if (!(vw > 0) || !(vh > 0)) return;
        var pad = vw <= 600 ? 16 : 8;
        var w = vw <= 600 ? vw - 2 * pad : Math.min(280, vw - 32);
        var left = Math.max(pad, Math.min(r.left, vw - w - pad));
        var top = r.bottom + 4, room = vh - top - 8;
        var mh = m.scrollHeight || 0;
        if (mh && room < Math.min(mh, 240) && r.top - 12 > room) {   // not enough room below → open above
            room = r.top - 12;
            top = Math.max(8, r.top - 4 - Math.min(mh, room));
        }
        m.style.left = Math.round(left) + 'px';
        m.style.top = Math.round(top) + 'px';
        m.style.width = Math.round(w) + 'px';
        m.style.maxHeight = Math.max(120, Math.round(room)) + 'px';
    }
    var _M = null;   // the menu of the page kit (one open at a time, Esc, arrows)
    function _menu(open) {
        if (_M) { if (open === undefined ? !_M.isOpen() : !!open) _M.open(); else _M.close(); return; }
        _show(open);
    }
    function _show(open) {
        var m = _host && _host.querySelector('#wts_well_menu'), b = _host && _host.querySelector('#wts_well_menu_btn');
        if (!m) return;
        var show = (open === undefined) ? m.hasAttribute('hidden') : !!open;
        if (show) { m.removeAttribute('hidden'); _say(''); _paintSwitcher(); _placeMenu(); } else m.setAttribute('hidden', '');
        if (b) b.setAttribute('aria-expanded', show ? 'true' : 'false');
    }
    function _ask(q, def) { return (typeof G.prompt === 'function') ? G.prompt(q, def == null ? '' : def) : null; }
    function _uiNew() {
        var nm = _ask('Name of the new well:', 'Well ' + (_readReg().wells.length + 1));
        if (nm == null) return;
        var r = create(nm);
        _say(r.ok ? 'Created ' + r.name : (r.message || r.error));
        if (!r.ok && typeof G.alert === 'function' && r.message) G.alert(r.message);
    }
    function _onMenu(act) {
        var reg = _readReg(), cur = _find(reg, reg.active), r;
        if (act === 'new') { _menu(false); _uiNew(); return; }
        if (act === 'dup') {
            var dn = _ask('Name of the copy:', cur.name + ' copy');
            if (dn == null) return;
            r = create(dn, { duplicate: true });
            _say(r.ok ? 'Duplicated as ' + r.name : (r.error === 'quota' ? r.message : ''));
            if (r.ok) _menu(false);
            return;
        }
        if (act === 'rename') {
            var nm = _ask('Rename well:', cur.name);
            if (nm == null) return;
            r = rename(reg.active, nm);
            _say(r.ok ? 'Renamed to ' + r.name : r.error);
            return;
        }
        if (act === 'delete') {
            if (reg.wells.length < 2) { _say('A project always has at least one well.'); return; }
            if (typeof G.confirm === 'function' && !G.confirm('Delete well "' + cur.name + '" and all its inputs and results?\n\nThis cannot be undone (unless you saved a project file).')) return;
            r = remove(reg.active);
            _say(r.ok ? 'Deleted.' : (r.message || r.error));
            return;
        }
        if (act === 'copy') {
            var from = _host.querySelector('#wts_well_copy_from');
            var pg = G.WTS_pageAutosave && G.WTS_pageAutosave.page ? G.WTS_pageAutosave.page() : '';
            r = copyPage(from ? from.value : '', pg);
            _say(r.ok ? 'Copied this page\'s inputs.' : r.error);
            return;
        }
        if (act === 'compare') { _menu(false); if (typeof G.WTS_nav === 'function') G.WTS_nav('wells'); return; }
        if (act === 'snap-page' || act === 'snap-job' || act === 'snap-wells') {
            share(act.slice(5)).then(function (res) {
                _say(res.ok ? 'Snapshot saved: ' + res.filename : (res.error === 'nothing to export' ? 'Nothing to export yet — run a calculation first.' : 'Snapshot failed.'));
            });
        }
    }
    function renderSwitcher(host) {
        if (!_hasDoc || !host || !('innerHTML' in host)) return;
        _ensureCss();
        _host = host;
        host.innerHTML =
            '<div class="wts-m wts-mw" data-wts-well-switcher="1">' +
              '<select id="wts_well_select" class="wts-well" aria-label="Well" title="Active well — each well keeps its own inputs and results"></select>' +
              '<button type="button" id="wts_well_menu_btn" class="wts-b wts-b--r wts-well-b" aria-haspopup="true" aria-expanded="false" aria-controls="wts_well_menu" ' +
                  'title="Well actions" aria-label="Well actions">&#8943;</button>' +
              '<div class="wts-mw-menu" id="wts_well_menu" role="group" aria-label="Well actions" hidden>' +
                '<button type="button" data-mw="new">New well…</button>' +
                '<button type="button" data-mw="dup">Duplicate this well…</button>' +
                '<button type="button" data-mw="rename">Rename…</button>' +
                '<button type="button" data-mw="delete">Delete this well…</button>' +
                '<div class="wts-mw-sep"></div>' +
                '<div class="wts-mw-h">Copy this page\'s inputs from</div>' +
                '<div class="wts-mw-row"><select id="wts_well_copy_from" aria-label="Copy inputs from well"></select>' +
                  '<button type="button" data-mw="copy">Copy</button></div>' +
                '<button type="button" data-mw="compare">Compare wells</button>' +
                '<div class="wts-mw-sep"></div>' +
                '<div class="wts-mw-h">Share read-only snapshot (HTML)</div>' +
                '<button type="button" data-mw="snap-page">This page</button>' +
                '<button type="button" data-mw="snap-job">Job report (this well)</button>' +
                '<button type="button" data-mw="snap-wells">All wells comparison</button>' +
                '<div class="wts-mw-msg" data-role="mw-msg" role="status"></div>' +
              '</div>' +
            '</div>';
        _paintSwitcher();
        var sel = host.querySelector('#wts_well_select');
        if (sel) sel.addEventListener('change', function () {
            var r = switchTo(sel.value);
            if (!r.ok) {
                _paintSwitcher();
                if (typeof G.alert === 'function') G.alert(r.message || ('Could not switch well: ' + r.error));
            }
        });
        var btn = host.querySelector('#wts_well_menu_btn');
        var menu = host.querySelector('#wts_well_menu');
        _M = null;
        if (btn && menu && G.WTS_ui && G.WTS_ui.menu) _M = G.WTS_ui.menu(btn, menu, { group: true, isOpen: function () { return !menu.hasAttribute('hidden'); }, show: _show });
        else if (btn) btn.addEventListener('click', function (e) { if (e && e.stopPropagation) e.stopPropagation(); _menu(); });
        if (menu) {
            menu.addEventListener('click', function (e) {
                if (e && e.stopPropagation) e.stopPropagation();
                var b = e.target && e.target.closest ? e.target.closest('[data-mw]') : null;
                if (b) _onMenu(b.getAttribute('data-mw'));
            });
            if (!_M) menu.addEventListener('keydown', function (e) { if (e.key === 'Escape') { _menu(false); if (btn && btn.focus) btn.focus(); } });
        }
    }

    // ───────────────────────────────────────────────────────────────
    // Events (no timers): results cache, auto-name, switcher refresh
    // ───────────────────────────────────────────────────────────────
    if (_hasDoc && typeof document.addEventListener === 'function') {
        document.addEventListener('wts:autosaved', function (e) {
            _writeResultsCache();
            // A well still named "Well N" takes the name typed in Client & Well Info.
            if (e && e.detail && e.detail.page === 'clientinfo') {
                var reg = _readReg(), w = _find(reg, reg.active), ciw = _cleanName(_ciActive().well);
                if (!reg.virtual && w && ciw && /^Well \d+$/.test(w.name) && ciw !== w.name) {
                    var was = w.name;
                    w.name = _uniqueName(reg, ciw, w.id);
                    // 5.5: journalled like a rename (no event, as in 5.3)
                    if (_writeReg(reg)) _journal("Well '" + _an(was) + "' (" + w.id + ") renamed to '" + _an(w.name) + "' from Client & Well Info");
                }
                _paintSwitcher();
            }
        });
        ['wts:well-changed', 'wts:project-loaded', 'wts:project-new'].forEach(function (t) {
            document.addEventListener(t, function () { _lastCache = null; _paintSwitcher(); });
        });
        document.addEventListener('click', function (e) {
            var m = _host && _host.querySelector('#wts_well_menu');
            if (m && !m.hasAttribute('hidden') && !(_host.contains && _host.contains(e.target))) _menu(false);
        });
    }
    if (typeof G.addEventListener === 'function') {
        try { G.addEventListener('pagehide', _writeResultsCache); } catch (e) {}
        try { G.addEventListener('resize', _placeMenu); G.addEventListener('scroll', _placeMenu, true); } catch (e) {}
    }

    G.WTS_wells = {
        list: list, active: active, switchTo: switchTo, create: create, rename: rename, remove: remove,
        copyPage: copyPage, results: results, table: table, renderPage: renderPage, renderSwitcher: renderSwitcher, meta: meta,
        tree: tree, addNode: addNode, renameNode: renameNode, removeNode: removeNode, move: move, siblings: siblings,
        groupByClientField: groupByClientField,
        captureWell: captureWell,
        storeBusy: _storeBusy,
        loadWarnings: function () { return _loadWarnings.slice(); },
        _isWellKey: _isWellKey
    };
    G.WTS_snapshot = { build: build, share: share, sanitize: sanitize };

    // ── Auto-mount into the page-header host (#wts_well_host) ──
    (function () {
        if (!_hasDoc) return;
        function mount() {
            try {
                var host = document.getElementById('wts_well_host');
                if (host && !host.getAttribute('data-mounted')) { renderSwitcher(host); host.setAttribute('data-mounted', '1'); }
            } catch (e) {}
        }
        if (document.readyState === 'loading' && document.addEventListener) document.addEventListener('DOMContentLoaded', mount);
        else (G.setTimeout || setTimeout)(mount, 0);
    })();

    // ── 5.0 (L6): WTS_store start-up and the report-snapshot copy ──
    // WTS_store is a Round-9 file (it loads after this one), so init() + migrate() start from the one-shot DOMContentLoaded
    // mount (no timer of our own). snap/<route> is a COPY of the active well's wts_report_snapshots (the host keeps reading
    // localStorage): written per route on each host write of the cache (an evicted route stays in the store), rebuilt on a
    // project / well change. Only in store mode.
    var _storeStartP = null;
    function storeStart() {
        if (_storeStartP) return _storeStartP;
        var S = _S();
        if (!S || typeof S.init !== 'function') return null;
        _storeStartP = S.init().then(function (r) {
            if (!r || r.engine !== 'idb' || typeof S.migrate !== 'function') return { init: r, migration: null };
            return S.migrate().then(function (m) {
                if (m && m.errors && m.errors.length) _warn('[WTS_wells] store migration incomplete (kept in localStorage):', m.errors);
                _emit('wts:store-ready', { engine: r.engine, migration: m });
                return { init: r, migration: m };
            });
        }).then(null, function (e) { _warn('[WTS_wells] store start failed', e); return null; });
        return _storeStartP;
    }
    function _snapId(route) { return String(route).replace(/[^A-Za-z0-9_.-]/g, '_').slice(0, 64); }
    function _syncSnaps(full) {
        if (!_storeMode()) return;
        var S = _S(), ls = _ls(), snaps = null;
        try { snaps = _parse(ls && ls.getItem('wts_report_snapshots')); } catch (e) { snaps = null; }
        if (full) { try { S.clear(['snap']); } catch (e) {} }
        if (!snaps || typeof snaps !== 'object' || Array.isArray(snaps)) return;
        Object.keys(snaps).forEach(function (route) {
            var id = _snapId(route), cur = S.getSync('snap/' + id), s = snaps[route];
            if (!id || !s) return;
            if (!full && cur && typeof cur === 'object' && cur.at === s.at) return;
            S.put('snap/' + id, s);
        });
    }
    if (_hasDoc && document.addEventListener) {
        try {
            document.addEventListener('DOMContentLoaded', function () { storeStart(); });
            if (document.readyState !== 'loading') { var P0 = G.Promise; if (P0) P0.resolve().then(storeStart); }
            document.addEventListener('wts:ls-write', function (e) { var d = e && e.detail; if (d && d.key === 'wts_report_snapshots' && !d.removed) _syncSnaps(false); });
            ['wts:project-loaded', 'wts:project-new', 'wts:well-changed'].forEach(function (t) { document.addEventListener(t, function () { _syncSnaps(true); }); });
        } catch (e) {}
    }
    G.WTS_wells.storeStart = storeStart;

})();

// ─── END 29-multiwell ─────────────────────────────────────────────


// ═══════════════════════════════════════════════════════════════════════
// ─── BEGIN 30-quick-report ───────────────────────────────────────────
// ═══════════════════════════════════════════════════════════════════════
// ════════════════════════════════════════════════════════════════════
// WTS — Layer 30 — Cross-Suite Quick Report PDF
//
// PURPOSE
//   Aggregates the most recently calculated outputs from every
//   calculator in the suite into a single, printable HTML report
//   (1-3 pages typical). The user can then "Save as PDF" from the
//   browser print dialog without having to PDF each calculator
//   individually and stitch them together.
//
//   Sections covered (each shown only if the corresponding module
//   has state under window.WTS_state.*):
//     • Header  — client / well / field, date, suite version
//     • WTS Flow Profile Summary
//     • ESD Hi-Pilot Analysis        (PASS / FAIL)
//     • ESD Lo-Pilot Analysis        (REACHABLE / UNREACHABLE)
//     • Hydrate Management Summary   (per-node risk + MeOH duty)
//     • Liquid Line / RO Sizing      (PROTECTED / UNDERSIZED)
//     • Pipe Service Life            (limiting segment, remaining days)
//     • PRiSM Well Test Analysis     (model, R², RMSE, AIC, k, kh, S, C,
//                                     ΔpS, FE, parameters, interpretation)
//
// PUBLIC API
//   window.WTS_quickReport = {
//       generate(opts?) → triggers window.print() with the report,
//       preview(opts?)  → returns the report HTML for inline preview,
//       setModules(keys) → which sections to include (default: all),
//       getModules()    → array of currently-selected module keys,
//       availableModules() → array of module keys that have state
//   };
//   window.WTS_renderQuickReportButton(container)
//       → mounts a "Quick Report" button into a host container
//
// CONVENTIONS
//   • Single outer IIFE, 'use strict'
//   • Vanilla JS only (Math.* + window.print)
//   • Print-friendly: @media print rules size at A4 portrait,
//     12px serif/sans body, hides on-screen controls
//   • Defensive: missing modules show a "Not run yet" placeholder
//     rather than throwing
// ════════════════════════════════════════════════════════════════════

(function () {
    'use strict';

    var _hasDoc = (typeof document !== 'undefined');
    var _hasWin = (typeof window !== 'undefined');
    var G       = _hasWin ? window : (typeof globalThis !== 'undefined' ? globalThis : {});

    function _log()  { if (typeof console !== 'undefined' && console.log)  try { console.log.apply(console, arguments); }  catch (e) {} }
    function _warn() { if (typeof console !== 'undefined' && console.warn) try { console.warn.apply(console, arguments); } catch (e) {} }
    function _err()  { if (typeof console !== 'undefined' && console.error) try { console.error.apply(console, arguments); } catch (e) {} }

    function _esc(s) {
        return String(s == null ? '' : s)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }
    function _isNum(v) { return (typeof v === 'number') && isFinite(v); }
    function _fmt(v, dp) {
        if (!_isNum(v)) return '—';
        var d = (dp == null) ? 2 : dp;
        if (Math.abs(v) >= 1e6) return v.toExponential(3);
        if (Math.abs(v) >= 1000) return v.toFixed(Math.min(d, 0));
        if (Math.abs(v) >= 1)    return v.toFixed(d);
        return v.toFixed(Math.max(d, 3));
    }
    function _fmtInt(v) {
        if (!_isNum(v)) return '—';
        return ((typeof (typeof window !== 'undefined' ? window : globalThis).WTS_fmtNum === 'function') ? (typeof window !== 'undefined' ? window : globalThis).WTS_fmtNum(Math.round(v), 0, 0) : Math.round(v).toLocaleString('en-US'));   // 4.7: the app number format
    }
    function _statusBadge(text, color) {
        return '<span style="display:inline-block;padding:2px 8px;border-radius:3px;' +
               'background:' + color + ';color:#fff;font-weight:600;font-size:11px;' +
               'letter-spacing:.04em;text-transform:uppercase">' + _esc(text) + '</span>';
    }
    function _greenBadge(text)  { return _statusBadge(text || 'PASS', '#2e8540'); }
    function _redBadge(text)    { return _statusBadge(text || 'FAIL', '#b22222'); }
    function _yellowBadge(text) { return _statusBadge(text || 'WARN', '#b59000'); }

    // ───────────────────────────────────────────────────────────────
    // Module catalogue — which keys to render, in what order, with
    // what label and what state-reader. Forward-compatible: adding a
    // new module is one line here.
    // ───────────────────────────────────────────────────────────────
    var MODULE_CATALOG = [
        { key: 'header',     label: 'Header' },
        { key: 'wts',        label: 'WTS Flow Profile Summary' },
        { key: 'esdhi',      label: 'ESD Hi-Pilot Analysis' },
        { key: 'esdlo',      label: 'ESD Lo-Pilot Analysis' },
        { key: 'hydrate',    label: 'Hydrate Management' },
        { key: 'liquidline', label: 'Liquid Line / RO Sizing' },
        { key: 'pipelife',   label: 'Pipe Service Life' },
        { key: 'prism',      label: 'PRiSM Well Test Analysis' },
        { key: 'signoff',    label: 'Prepared / checked / approved' }   // 5.0 L7: sign-off block from WTS_audit (initials + role only)
    ];

    var SELECTED = null;   // null = all; otherwise array of keys

    function setModules(keys) {
        if (!keys) { SELECTED = null; return getModules(); }
        if (!Array.isArray(keys)) { SELECTED = null; return getModules(); }
        SELECTED = keys.slice();
        return SELECTED.slice();
    }
    function getModules() {
        if (SELECTED) return SELECTED.slice();
        var out = [];
        for (var i = 0; i < MODULE_CATALOG.length; i++) out.push(MODULE_CATALOG[i].key);
        return out;
    }
    function availableModules() {
        var out = [];
        for (var i = 0; i < MODULE_CATALOG.length; i++) {
            var k = MODULE_CATALOG[i].key;
            if (k === 'header') continue;
            if (_hasState(k)) out.push(k);
        }
        return out;
    }

    function _hasState(key) {
        switch (key) {
            case 'signoff': var S5 = _signoffs(); return !!(S5.prepared || S5.checked || S5.approved);
            case 'wts':        return !!(G.WTS_state && (G.WTS_state.nodes || G.WTS_state.flow));
            case 'esdhi':      return !!(G.WTS_state && G.WTS_state.esdHiPilot);
            case 'esdlo':      return !!(G.WTS_state && G.WTS_state.esdLoPilot);
            case 'hydrate':    return !!(G.WTS_state && G.WTS_state.hydrate);
            case 'liquidline': return !!(G.WTS_state && G.WTS_state.liquidline);
            case 'pipelife':   return !!(G.WTS_state && G.WTS_state.pipelife);
            case 'prism': {
                // A workspace mode (PRiSM_modeExt) with a key line has results.
                if (_prismExtKeyLine()) return true;
                // A fit exists, or a model is chosen and data is loaded.
                if (_prismFit()) return true;
                var st = G.PRiSM_state, ds = G.PRiSM_dataset;
                return !!(st && st.model && ds && ds.t && ds.t.length);
            }
            default:           return false;
        }
    }

    // ─── PRiSM helpers ────────────────────────────────────────────
    // Last fit through the C4 getter (normalised keys), else the raw state
    // with both key spellings accepted (R2/r2, RMSE/rmse, AIC/aic, model/modelKey).
    function _num() {
        for (var i = 0; i < arguments.length; i++) if (_isNum(arguments[i])) return arguments[i];
        return NaN;
    }
    function _prismFit() {
        var f = null;
        if (typeof G.PRiSM_getLastFit === 'function') {
            try { f = G.PRiSM_getLastFit(); } catch (e) { f = null; }
        }
        if (!f && G.PRiSM_state && G.PRiSM_state.lastFit && typeof G.PRiSM_state.lastFit === 'object') f = G.PRiSM_state.lastFit;
        if (!f) return null;
        return {
            modelKey: f.modelKey || f.model || (G.PRiSM_state && G.PRiSM_state.model) || null,
            source: f.source || '', kind: f.kind || 'pressure',
            r2: _num(f.r2, f.R2), rmse: _num(f.rmse, f.RMSE), aic: _num(f.aic, f.AIC),
            ci95: f.ci95 || f.CI95 || {}, params: f.params || {}, phys: f.phys || {},
            converged: f.converged, iterations: f.iterations, stale: !!f.stale, staleText: f.staleText || ''
        };
    }
    function _prismModelLabel(key) {
        var e = key && G.PRiSM_MODELS ? G.PRiSM_MODELS[key] : null;
        var lbl = (e && (e.label || e.name)) || '';
        if (!lbl && key) lbl = String(key).replace(/([a-z])([A-Z])/g, '$1 $2').replace(/^./, function (c) { return c.toUpperCase(); });
        return lbl;
    }
    // Workspace mode (PRiSM_modeExt[PRiSM.mode]) and its report key line
    // (36: PRiSM_reportKeyLine), resolved at call time; '' in the built-in modes.
    function _prismExt() {
        if (typeof G.PRiSM_activeModeExt === 'function') { try { return G.PRiSM_activeModeExt() || null; } catch (e) { return null; } }
        var m = G.PRiSM && G.PRiSM.mode, X = G.PRiSM_modeExt;
        if (typeof m !== 'string' || m === 'transient' || m === 'decline' || m === 'combined') return null;
        var e = (X && typeof X === 'object' && Object.prototype.hasOwnProperty.call(X, m)) ? X[m] : null;
        return (e && typeof e === 'object' && typeof e.label === 'string' && e.label) ? e : null;
    }
    function _prismExtKeyLine() {
        if (!_prismExt() || typeof G.PRiSM_reportKeyLine !== 'function') return '';
        var kl = '';
        try { kl = G.PRiSM_reportKeyLine(); } catch (e) { _warn('reportKeyLine failed', e); kl = ''; }
        return (typeof kl === 'string') ? kl : '';
    }
    // Key results: the report layer's summary when present, else computed
    // here from lastFit.phys and the well inputs (field units).
    function _prismResults(fit) {
        if (typeof G.PRiSM_reportResults === 'function') {
            try { var r = G.PRiSM_reportResults(); if (r) return r; } catch (e) { _warn('reportResults failed', e); }
        }
        var ph = (fit && fit.phys) || {};
        var w = null;
        if (typeof G.PRiSM_getWell === 'function') { try { w = G.PRiSM_getWell(); } catch (e) { w = null; } }
        if (!w) {
            var s = G.PRiSM_pvt || {}, c = s._computed || {};
            w = { q: s.q, B: _num(s.Bo, c.B), mu: _num(s.mu_o, c.mu), h: s.h, rw: s.rw,
                  pi: (s.provenance && s.provenance.p_res && s.provenance.p_res !== 'default') ? s.p_res : null, fluid: s.fluidType };
        }
        var k = _num(ph.k), kh = _num(ph.kh, k * w.h), S = _num(ph.S, fit && fit.params ? fit.params.S : NaN);
        var out = { k: k, kh: kh, S: S, C: _num(ph.C), Cd: _num(ph.Cd, fit && fit.params ? fit.params.Cd : NaN), dpS: NaN, FE: NaN };
        if (w.fluid !== 'gas') out.dpS = 141.2 * w.q * w.B * w.mu * S / kh;
        var ds = G.PRiSM_dataset, pi = _num(ph.pi, w.pi);
        if (_isNum(out.dpS) && _isNum(pi) && ds && ds.p && ds.p.length) {
            var pwf = ds.p[ds.p.length - 1], dd = pi - pwf;
            if (_isNum(pwf) && dd > 0) out.FE = (dd - out.dpS) / dd;
        }
        return out;
    }

    // ───────────────────────────────────────────────────────────────
    // Section renderers — each returns a full HTML fragment for the
    // report (or a "Not run yet" placeholder).
    // ───────────────────────────────────────────────────────────────
    function _placeholder(label) {
        return '<div class="qr-placeholder">' + _esc(label) + ' — not run yet.</div>';
    }

    function _row(label, value, units) {
        var v = (value === undefined || value === null || value === '') ? '—' : _esc(value);
        if (units) v += ' <span class="qr-units">' + _esc(units) + '</span>';
        return '<tr><th>' + _esc(label) + '</th><td>' + v + '</td></tr>';
    }

    function _section(title, bodyHTML, extra) {
        var ex = extra ? (' ' + extra) : '';
        return '<section class="qr-section"' + ex + '>' +
               '<h2 class="qr-section-title">' + _esc(title) + '</h2>' +
               bodyHTML + '</section>';
    }

    // ─── Header ───────────────────────────────────────────────────
    function _renderHeader() {
        // Client & Well Info page persists to localStorage 'h2oil_client_info'
        // ({client, well, field, ref, engineer, …}); WTS_state.clientInfo is
        // only populated by project files.
        var ci = {};
        try { ci = JSON.parse(G.localStorage.getItem('h2oil_client_info') || '{}') || {}; } catch (e) { ci = {}; }
        if (G.WTS_state && G.WTS_state.clientInfo) {
            var pci = G.WTS_state.clientInfo;
            for (var pk in pci) if (Object.prototype.hasOwnProperty.call(pci, pk) && ci[pk] == null) ci[pk] = pci[pk];
        }
        ci.clientName = ci.clientName || ci.client;
        ci.wellName   = ci.wellName   || ci.well;
        ci.jobId      = ci.jobId      || ci.ref;
        var now = new Date();
        var dateStr = now.toISOString().substring(0, 10) + ' ' +
                      now.toTimeString().substring(0, 5);
        var version = (G.WTS_VERSION || G.PRiSM_VERSION || '1.0');
        var meta =
            '<table class="qr-meta">' +
            '<tr><th>Client</th><td>' + _esc(ci.clientName || ci.operator || '—') + '</td>' +
            '<th>Well</th><td>' + _esc(ci.wellName || '—') + '</td></tr>' +
            '<tr><th>Field</th><td>' + _esc(ci.fieldName || ci.field || '—') + '</td>' +
            '<th>Date</th><td>' + _esc(dateStr) + '</td></tr>' +
            '<tr><th>Job ID</th><td>' + _esc(ci.jobId || ci.afe || '—') + '</td>' +
            '<th>Engineer</th><td>' + _esc(ci.engineer || ci.user || '—') + '</td></tr>' +
            '</table>';
        return '<header class="qr-header">' +
               '<div class="qr-logo">H2Oil</div>' +
               '<div class="qr-titleblock">' +
               '<h1>Well Testing Suite — Quick Report</h1>' +
               '<div class="qr-subtitle">Aggregated calculator outputs · suite v' +
               _esc(version) + '</div>' +
               '</div>' +
               '</header>' + meta;
    }

    // ─── WTS Flow Profile ─────────────────────────────────────────
    function _renderWTSSummary() {
        if (!_hasState('wts')) return _placeholder('WTS Flow Profile');
        var s = G.WTS_state;
        var rows = '';
        var fp = s.flow || {};
        rows += _row('Wellhead Pressure', _fmt(fp.wellheadPressure, 0), 'psig');
        rows += _row('Wellhead Temperature', _fmt(fp.wellheadTemp, 1), '°F');
        rows += _row('Gas Rate',  _fmt(fp.gasRate, 2),  'MMscf/d');
        rows += _row('Oil Rate',  _fmtInt(fp.oilRate),  'STB/d');
        rows += _row('Water Rate', _fmtInt(fp.waterRate), 'bbl/d');
        // v4.1: GOR1 (separator) / GOR2 (tank flash, Standing PVT estimate) / total from the steady flow.lp block, and the
        // simulator's metered GOR1 / GOR2 (FE-101 / FT-201 over the oil meter) when the live view has published WTS_state.sim
        var lp = (fp.lp && typeof fp.lp === 'object') ? fp.lp : null;
        if (lp) {
            rows += _row('GOR1 (separator)', _fmtInt(lp.gor1), 'scf/STB');
            rows += _row('GOR2 (tank, PVT est.)', _fmtInt(lp.gor2), 'scf/STB');
            rows += _row('Total GOR', _fmtInt(lp.gorTot), 'scf/STB');
        }
        var sr = (s.sim && s.sim.rates && typeof s.sim.rates === 'object') ? s.sim.rates : null;
        if (sr && (_isNum(sr.gor1) || _isNum(sr.gor2)))
            rows += _row('Simulator GOR1 / GOR2 (metered)', _fmtInt(sr.gor1) + ' / ' + _fmtInt(sr.gor2), 'scf/STB');
        // CK-101 manifold: the bean is the in-service leg's; the positive (fixed) choke leg is named (the adjustable leg reads as before)
        rows += _row(fp.ck1 && fp.ck1.leg === 'fixed' ? 'Choke Bean (positive choke)' : 'Choke Bean', _fmt(fp.chokeBean, 0), '/64"');
        rows += _row('Separator Pressure', _fmt(fp.separatorPressure, 0), 'psig');

        var nodeRows = '';
        if (Array.isArray(s.nodes) && s.nodes.length) {
            nodeRows =
                '<h3 class="qr-h3">Node-by-Node Profile</h3>' +
                '<table class="qr-table">' +
                '<thead><tr><th>Node</th><th>P (psig)</th><th>T (°F)</th><th>v (ft/s)</th></tr></thead><tbody>';
            for (var i = 0; i < s.nodes.length; i++) {
                var n = s.nodes[i] || {};
                nodeRows += '<tr><td>' + _esc(n.label || n.name || ('#' + (i + 1))) + '</td>' +
                            '<td>' + _fmt(n.pressure, 0) + '</td>' +
                            '<td>' + _fmt(n.temperature, 1) + '</td>' +
                            '<td>' + _fmt(n.velocity, 1) + '</td></tr>';
            }
            nodeRows += '</tbody></table>';
        }
        return _section('WTS Flow Profile Summary',
            '<table class="qr-kv">' + rows + '</table>' + nodeRows);
    }

    // ─── ESD Hi-Pilot ─────────────────────────────────────────────
    function _renderESDHi() {
        if (!_hasState('esdhi')) return _placeholder('ESD Hi-Pilot');
        var e = G.WTS_state.esdHiPilot;
        // 6.6: a result of an older release (no verdict) knows neither the gas warming up nor the MAWP: no green from it
        var badge = (e.pass === true && !e.verdict) ? _yellowBadge('PASS OF AN OLDER RELEASE: CALCULATE AGAIN') :
                    (e.pass === true)  ? _greenBadge('PASS') :
                    (e.verdict === 'unsure') ? _yellowBadge('NOT SURE') :      // 6.6: long enough only at constant temperature
                    (e.verdict === 'unprotected') ? _redBadge('NOT PROTECTED') :
                    (e.pass === false) ? _redBadge('FAIL') :
                                         _yellowBadge('INDETERMINATE');
        var rows = '';
        rows += _row('Hi-Pilot Setting',     _fmt(e.hiPilotSetting_psig, 0), 'psig');
        rows += _row('Rupture Disc Setting', _fmt(e.rdSetting_psig, 0),       'psig');
        rows += _row('Section MAWP',         _fmt(e.mawp_psig, 0),            'psig');
        rows += _row('Time to Reach RV',     _fmt(e.timeToReachRV_s, 2),      's');
        if (e.timeToReachRV_warm_s != null) rows += _row('Time to Reach RV, gas warming up', _fmt(e.timeToReachRV_warm_s, 2), 's');
        rows += _row('ESD Response Window',  _fmt(e.esdResponseTime_s, 2),    's');
        rows += _row('Margin',                _fmt(e.marginSeconds, 2),        's');
        rows += _row('Gas Released to Atm.', _fmtInt(e.gasReleasedToAtmosphere_scf), 'scf');
        var rationale = e.rationale ? ('<p class="qr-rationale">' + _esc(e.rationale) + '</p>') : '';
        return _section('ESD Hi-Pilot Analysis',
            '<p class="qr-status">Status: ' + badge + '</p>' +
            '<table class="qr-kv">' + rows + '</table>' + rationale);
    }

    // ─── ESD Lo-Pilot ─────────────────────────────────────────────
    function _renderESDLo() {
        if (!_hasState('esdlo')) return _placeholder('ESD Lo-Pilot');
        var e = G.WTS_state.esdLoPilot;
        var reachable = (e.reachable === true);
        var badge = reachable ? _greenBadge('REACHABLE') : _redBadge('UNREACHABLE');
        var rows = '';
        rows += _row('Lo-Pilot (PSL) Target', _fmt(e.psl_target_psig, 0), 'psig');
        rows += _row('Operating Pressure',    _fmt(e.operating_psig, 0),  'psig');
        rows += _row('Drawdown Required',     _fmt(e.drawdown_psi, 0),    'psi');
        rows += _row('Detection Time',        _fmt(e.detectionTime_s, 1), 's');
        var note = e.recommendation ? ('<p class="qr-rationale">' + _esc(e.recommendation) + '</p>') : '';
        return _section('ESD Lo-Pilot Analysis',
            '<p class="qr-status">Status: ' + badge + '</p>' +
            '<table class="qr-kv">' + rows + '</table>' + note);
    }

    // ─── Hydrate Management ───────────────────────────────────────
    function _renderHydrate() {
        if (!_hasState('hydrate')) return _placeholder('Hydrate Management');
        var h = G.WTS_state.hydrate;
        var nodes = Array.isArray(h.nodes) ? h.nodes : [];
        var red = 0, yellow = 0, green = 0;
        var totalMeOH = 0;
        for (var i = 0; i < nodes.length; i++) {
            var n = nodes[i];
            var r = String(n.risk || '').toLowerCase();
            if (r === 'red')    red++;
            else if (r === 'yellow') yellow++;
            else green++;
            if (_isNum(n.meoh_ccmin)) totalMeOH += n.meoh_ccmin;
        }
        var summary =
            '<p class="qr-status">Risk: ' +
            _redBadge(red + ' RED') + ' &nbsp; ' +
            _yellowBadge(yellow + ' YELLOW') + ' &nbsp; ' +
            _greenBadge(green + ' GREEN') + '</p>';
        var rows = '';
        rows += _row('Inhibitor', h.inhibitor || 'MeOH');
        rows += _row('Total Inhibitor Required', _fmt(totalMeOH || h.total_inhibitor_ccmin, 1), 'cc/min');
        rows += _row('Subcooling Margin', _fmt(h.subcooling_F, 1), '°F');
        var nodeTbl = '';
        if (nodes.length) {
            nodeTbl =
                '<h3 class="qr-h3">Per-Node Risk</h3>' +
                '<table class="qr-table"><thead>' +
                '<tr><th>Node</th><th>T (°F)</th><th>P (psig)</th><th>Hydrate T (°F)</th>' +
                '<th>Δsub (°F)</th><th>Risk</th></tr></thead><tbody>';
            for (var j = 0; j < nodes.length; j++) {
                var nn = nodes[j];
                var rk = String(nn.risk || '').toLowerCase();
                var rkBadge = (rk === 'red')    ? _redBadge('RED') :
                              (rk === 'yellow') ? _yellowBadge('YELLOW') :
                                                  _greenBadge('GREEN');
                nodeTbl += '<tr><td>' + _esc(nn.label || nn.name || ('Node ' + (j + 1))) + '</td>' +
                           '<td>' + _fmt(nn.temp_F, 1) + '</td>' +
                           '<td>' + _fmt(nn.p_psig, 0) + '</td>' +
                           '<td>' + _fmt(nn.thyd_F, 1) + '</td>' +
                           '<td>' + _fmt(nn.subcool_F, 1) + '</td>' +
                           '<td>' + rkBadge + '</td></tr>';
            }
            nodeTbl += '</tbody></table>';
        }
        return _section('Hydrate Management', summary + '<table class="qr-kv">' + rows + '</table>' + nodeTbl);
    }

    // ─── Liquid Line / RO ──────────────────────────────────────────
    function _renderLiquidLine() {
        if (!_hasState('liquidline')) return _placeholder('Liquid Line / RO Sizing');
        var l = G.WTS_state.liquidline;
        var protected_ = (l.protected === true || l.status === 'PROTECTED');
        var badge = protected_ ? _greenBadge('PROTECTED') : _redBadge('UNDERSIZED');
        var rows = '';
        rows += _row('Recommended RO',  _fmt(l.ro_recommended_64ths, 0), '/64"');
        rows += _row('Selected RO',     _fmt(l.ro_selected_64ths, 0),    '/64"');
        rows += _row('Velocity at RO',  _fmt(l.velocity_ftps, 1),        'ft/s');
        rows += _row('LCV Size',        _fmt(l.lcv_in, 2),               'in');
        rows += _row('Gas Blowby Margin', _fmt(l.blowby_margin, 2), '');
        var note = l.note ? ('<p class="qr-rationale">' + _esc(l.note) + '</p>') : '';
        return _section('Liquid Line / RO Sizing',
            '<p class="qr-status">Status: ' + badge + '</p>' +
            '<table class="qr-kv">' + rows + '</table>' + note);
    }

    // ─── Pipe Service Life ────────────────────────────────────────
    function _renderPipeLife() {
        if (!_hasState('pipelife')) return _placeholder('Pipe Service Life');
        var p = G.WTS_state.pipelife;
        var lim = p.limiting_segment || {};
        var days = _isNum(p.overall_min_life_days) ? p.overall_min_life_days : null;
        var badge;
        if (days == null)        badge = _yellowBadge('N/A');
        else if (days < 30)      badge = _redBadge('CRITICAL');
        else if (days < 180)     badge = _yellowBadge('MONITOR');
        else                     badge = _greenBadge('OK');
        var rows = '';
        rows += _row('Limiting Segment', lim.label || lim.name || '—');
        rows += _row('Remaining Service Life', _fmt(days, 1), 'days');
        rows += _row('Time-to-Failure (current WT)', _fmt(lim.time_to_failure_at_current_days, 1), 'days');
        rows += _row('Erosion Rate', _fmt(lim.erosion_rate_mils_yr, 1), 'mils/year');
        rows += _row('Sand Rate', _fmt(p.sand_rate_lbMMscf, 1), 'lb/MMscf');
        rows += _row('Erosion Model', p.erosion_model_label || '—', '');

        var segs = Array.isArray(p.segments) ? p.segments : [];
        var segTbl = '';
        if (segs.length) {
            segTbl =
                '<h3 class="qr-h3">All Segments</h3>' +
                '<table class="qr-table"><thead>' +
                '<tr><th>Segment</th><th>Erosion (mpy)</th><th>RSL (days)</th><th>TTF (days)</th><th>MAWP (psig)</th></tr></thead><tbody>';
            for (var i = 0; i < segs.length; i++) {
                var sg = segs[i] || {};
                segTbl += '<tr><td>' + _esc(sg.label || sg.name || ('#' + (i + 1))) + '</td>' +
                          '<td>' + _fmt(sg.erosion_rate_mils_yr, 1) + '</td>' +
                          '<td>' + _fmt(sg.remaining_service_life_days, 1) + '</td>' +
                          '<td>' + _fmt(sg.time_to_failure_at_current_days, 1) + '</td>' +
                          '<td>' + _fmt(sg.max_allowable_pressure_psig, 0) + '</td></tr>';
            }
            segTbl += '</tbody></table>';
        }
        return _section('Pipe Service Life',
            '<p class="qr-status">Status: ' + badge + '</p>' +
            '<table class="qr-kv">' + rows + '</table>' + segTbl);
    }

    // ─── PRiSM Well Test Analysis ──────────────────────────────────
    var PRISM_SOURCES = { regression: 'Regression', automatch: 'Auto-match', match: 'Type-curve match', semilog: 'Straight line' };
    function _sig(v, n) {
        if (!_isNum(v)) return '—';
        var a = Math.abs(v);
        if (a === 0) return '0';
        if (a >= 1e5 || a < 1e-3) return v.toExponential(n - 1).replace('e+', 'e');
        return v.toFixed(Math.max(0, n - 1 - Math.floor(Math.log(a) / Math.LN10 + 1e-12)));
    }
    function _pm(ci, key, dp) {
        var c = ci && ci[key];
        if (!c || c.length !== 2 || !_isNum(c[0]) || !_isNum(c[1])) return '';
        return ' ± ' + (Math.abs(c[1] - c[0]) / 2).toFixed(dp);
    }
    function _renderPRiSM() {
        if (!_hasState('prism')) return _placeholder('PRiSM Well Test Analysis');
        var extLine = _prismExtKeyLine();
        if (extLine) {
            // ext mode: the mode's key line replaces the PTA fit line
            return _section('PRiSM Well Test Analysis', '<table class="qr-kv">' +
                _row('Analysis', _prismExt().label) + _row('Result', extLine) + '</table>');
        }
        var ps = G.PRiSM_state || {};
        var fit = _prismFit();
        var key = (fit && fit.modelKey) || ps.model || '';
        var res = fit ? (_prismResults(fit) || {}) : {};
        var rows = '';
        rows += _row('Model', key ? (res.modelLabel || _prismModelLabel(key)) + ' (' + key + ')' : '—');
        if (!fit) {
            rows += _row('Result', 'No fit yet — model chosen and data loaded');
            return _section('PRiSM Well Test Analysis', '<table class="qr-kv">' + rows + '</table>');
        }
        var ci = res.ci || fit.ci95 || {};
        rows += _row('Result from', PRISM_SOURCES[fit.source] || fit.source || '—');
        rows += _row('R²', _isNum(fit.r2) ? fit.r2.toFixed(5) : '—');
        rows += _row('RMSE', _sig(fit.rmse, 3), fit.kind === 'rate' ? 'rate units' : 'psi');
        rows += _row('AIC', _isNum(fit.aic) ? fit.aic.toFixed(1) : '—');
        if (fit.kind !== 'rate') {
            rows += _row('Permeability k', _isNum(res.k) ? _sig(res.k, 3) + _pm(ci, 'k', res.k >= 10 ? 1 : 2) : '—', 'md');
            rows += _row('Permeability-thickness kh', _sig(res.kh, 4), 'md·ft');
            rows += _row('Skin S', _isNum(res.S) ? res.S.toFixed(2) + _pm(ci, 'S', 2) : '—');
            rows += _row('Wellbore storage C', _sig(res.C, 3), 'bbl/psi');
            rows += _row('Pressure drop due to skin ΔpS', _sig(res.dpS, 3), 'psi');
            rows += _row('Flow efficiency FE', _sig(res.FE, 3));
        }
        if (fit.stale) rows += _row('Note', fit.staleText || 'The fit was made on different data or a different model — re-run it.');
        var params = fit.params || {};
        var paramRows = '';
        var paramKeys = [];
        for (var k in params) if (Object.prototype.hasOwnProperty.call(params, k) && k.indexOf('__') !== 0) paramKeys.push(k);
        if (paramKeys.length) {
            paramRows = '<h3 class="qr-h3">Model Parameters</h3>' +
                '<table class="qr-table"><thead><tr><th>Parameter</th><th>Value</th></tr></thead><tbody>';
            for (var pi = 0; pi < paramKeys.length; pi++) {
                var pk = paramKeys[pi];
                var pv = params[pk];
                paramRows += '<tr><td>' + _esc(pk) + '</td><td>' +
                             (_isNum(pv) ? _fmt(pv, 4) : _esc(Array.isArray(pv) ? '(' + pv.length + ' items)' : pv)) + '</td></tr>';
            }
            paramRows += '</tbody></table>';
        }
        var narrative = (ps.interp && ps.interp.narrative) || '';
        var interp = narrative ? ('<p class="qr-rationale">' + _esc(narrative) + '</p>') : '';
        return _section('PRiSM Well Test Analysis',
            '<table class="qr-kv">' + rows + '</table>' + paramRows + interp);
    }

    // ───────────────────────────────────────────────────────────────
    // CSS (print-friendly)
    // ───────────────────────────────────────────────────────────────
    // 5.0 L7 (docs/V5-PLAN.md §3.7): Prepared / checked / approved from the project journal (WTS_audit, read at call time). Initials and
    // role only (owner decision O7). Nothing is rendered when nobody has signed (no placeholder), so a report without sign-offs is unchanged.
    function _signoffs() {
        var A = G.WTS_audit;
        try { return (A && !A.NOT_BUILT && typeof A.signoffs === 'function') ? (A.signoffs() || {}) : {}; } catch (e) { return {}; }
    }
    function _renderSignoff() {
        var S = _signoffs(), roles = ['prepared', 'checked', 'approved'], LBL = { prepared: 'Prepared', checked: 'Checked', approved: 'Approved' }, rows = '';
        for (var i = 0; i < roles.length; i++) {
            var r = S[roles[i]];
            rows += '<tr><td>' + LBL[roles[i]] + '</td><td>' + (r ? _esc(r.initials) : '&nbsp;') + '</td><td>' + (r ? _esc(String(r.at || '').replace('T', ' ').slice(0, 16)) : '&nbsp;') +
                '</td><td>' + (r && r.fingerprint ? _esc(r.fingerprint) : '&nbsp;') + '</td></tr>';
        }
        if (!S.prepared && !S.checked && !S.approved) return '';
        return _section('Prepared / checked / approved', '<table class="qr-table"><thead><tr><th>Role</th><th>Initials</th><th>Date (UTC)</th><th>Fingerprint at signing</th></tr></thead><tbody>' + rows + '</tbody></table>' +
            '<p class="qr-note">Initials and roles only. The fingerprint compares a report with the one that was signed (edit detection, not a signature).</p>');
    }

    function _styles() {
        return [
            '@page { size: A4 portrait; margin: 14mm 12mm; }',
            'body.qr-print { background:#fff;color:#000;font-family:Segoe UI,Calibri,Arial,sans-serif;' +
                'font-size:11pt;line-height:1.4;margin:0;padding:0; }',
            '.qr-page { max-width:190mm;margin:0 auto;padding:8mm 6mm; }',
            '.qr-controls { display:flex;gap:8px;justify-content:flex-end;padding:8px 12px;' +
                'background:#f3f4f6;border-bottom:1px solid #d0d7de; }',
            '.qr-controls button { padding:6px 14px;background:#1f6feb;color:#fff;border:0;' +
                'border-radius:4px;cursor:pointer;font-size:12px;font-weight:600 }',
            '.qr-controls button.secondary { background:#fff;color:#1f6feb;border:1px solid #1f6feb }',
            '@media print { .qr-controls { display:none !important } }',
            'header.qr-header { display:flex;align-items:center;gap:16px;padding-bottom:10px;' +
                'border-bottom:3px solid #1f6feb;margin-bottom:10px }',
            '.qr-logo { font-size:28pt;font-weight:800;letter-spacing:-1px;color:#1f6feb }',
            '.qr-titleblock h1 { font-size:18pt;margin:0;color:#1f3a5f;font-weight:700 }',
            '.qr-subtitle { font-size:10pt;color:#6e7681;margin-top:2px }',
            '.qr-meta { width:100%;border-collapse:collapse;margin-bottom:12px;font-size:10pt }',
            '.qr-meta th { background:#f3f4f6;color:#1f3a5f;font-weight:600;text-align:left;' +
                'padding:4px 8px;border:1px solid #d0d7de;width:15% }',
            '.qr-meta td { padding:4px 8px;border:1px solid #d0d7de;width:35% }',
            '.qr-section { page-break-inside:avoid;margin-bottom:14px;padding-bottom:6px;' +
                'border-bottom:1px dotted #d0d7de }',
            '.qr-section:last-child { border-bottom:0 }',
            '.qr-section-title { font-size:13pt;color:#1f3a5f;margin:0 0 6px 0;font-weight:700;' +
                'border-bottom:1px solid #1f6feb;padding-bottom:2px }',
            '.qr-h3 { font-size:11pt;margin:8px 0 4px;color:#1f3a5f;font-weight:600 }',
            '.qr-status { margin:4px 0 8px 0;font-size:11pt;font-weight:600 }',
            '.qr-rationale { margin:6px 0 0;font-size:10pt;color:#444;font-style:italic;' +
                'background:#f9fafb;padding:6px 10px;border-left:3px solid #1f6feb }',
            '.qr-kv { width:100%;border-collapse:collapse;font-size:10pt;margin-bottom:6px }',
            '.qr-kv th { background:#f8f9fb;color:#222;font-weight:600;text-align:left;' +
                'padding:3px 8px;width:38%;border:1px solid #e5e7eb }',
            '.qr-kv td { padding:3px 8px;border:1px solid #e5e7eb }',
            '.qr-units { color:#6e7681;font-size:9pt }',
            '.qr-table { width:100%;border-collapse:collapse;font-size:9pt;margin:4px 0 8px }',
            '.qr-table th { background:#1f3a5f;color:#fff;font-weight:600;text-align:left;' +
                'padding:4px 8px;border:1px solid #1f3a5f }',
            '.qr-table td { padding:3px 8px;border:1px solid #e5e7eb }',
            '.qr-table tr:nth-child(even) td { background:#fafbfc }',
            '.qr-placeholder { padding:8px 12px;background:#f9fafb;color:#6e7681;border:1px dashed #d0d7de;' +
                'border-radius:4px;font-style:italic;font-size:10pt;margin-bottom:10px }',
            '.qr-footer { font-size:8pt;color:#6e7681;text-align:center;margin-top:14px;' +
                'border-top:1px solid #e5e7eb;padding-top:6px }'
        ].join('\n');
    }

    // ───────────────────────────────────────────────────────────────
    // Assemble the full HTML doc
    // ───────────────────────────────────────────────────────────────
    function _renderSection(key) {
        switch (key) {
            case 'header':     return _renderHeader();
            case 'wts':        return _renderWTSSummary();
            case 'esdhi':      return _renderESDHi();
            case 'esdlo':      return _renderESDLo();
            case 'hydrate':    return _renderHydrate();
            case 'liquidline': return _renderLiquidLine();
            case 'pipelife':   return _renderPipeLife();
            case 'prism':      return _renderPRiSM();
            case 'signoff':    return _renderSignoff();
            default:           return '';
        }
    }

    function _buildHTML(opts) {
        opts = opts || {};
        var keys = opts.modules ? opts.modules.slice() : getModules();
        var sections = [];
        // Always emit header first if it's in the catalog (even if not selected)
        var hasHeader = false;
        for (var i = 0; i < keys.length; i++) if (keys[i] === 'header') hasHeader = true;
        if (!hasHeader) sections.push(_renderSection('header'));
        for (var j = 0; j < keys.length; j++) sections.push(_renderSection(keys[j]));
        var generated = new Date().toISOString();
        var version = (G.WTS_VERSION || G.PRiSM_VERSION || '1.0');
        var footer = '<div class="qr-footer">Generated by H2Oil Well Testing Suite v' +
                     _esc(version) + ' · ' + _esc(generated) + '</div>';
        return '<!DOCTYPE html>' +
               '<html lang="en"><head><meta charset="utf-8">' +
               '<title>H2Oil Well Testing — Quick Report</title>' +
               '<style>' + _styles() + '</style>' +
               '</head><body class="qr-print">' +
               '<div class="qr-controls">' +
               '<button class="secondary" onclick="window.close()">Close</button>' +
               '<button onclick="window.print()">Print / Save PDF</button>' +
               '</div>' +
               '<div class="qr-page">' + sections.join('') + footer + '</div>' +
               '</body></html>';
    }

    // ───────────────────────────────────────────────────────────────
    // preview(opts) → returns HTML string (without auto-print)
    // ───────────────────────────────────────────────────────────────
    function preview(opts) {
        try { return _buildHTML(opts); }
        catch (e) { _err('preview failed', e); return '<!-- preview error: ' + _esc(e.message) + ' -->'; }
    }

    // ───────────────────────────────────────────────────────────────
    // generate(opts) → opens a new window with the report and triggers print
    // ───────────────────────────────────────────────────────────────
    function generate(opts) {
        try { if (G.WTS_ui && G.WTS_ui.settle) G.WTS_ui.settle(); } catch (e) { /* the kit is optional */ }
        // The host's job report covers every calculator the user has run
        // (captured automatically), with the shared report styling, the
        // Client & Well Info cover and the iOS PDF path. The legacy
        // per-module summary below remains as a fallback.
        if (typeof G.WTS_exportJobReport === 'function') {
            try { G.WTS_exportJobReport(opts); return { opened: true, delegated: true }; }
            catch (e) { _warn('job report failed — falling back to legacy quick report', e); }
        }
        var html = _buildHTML(opts);
        // One PDF path (5.0 L7): in the iOS app the host's PDF override receives the report (the same path the job report uses);
        // a web browser keeps the print window below.
        if (typeof G.__reportOverride === 'function') {
            try { G.__reportOverride('Quick Report', html.replace(/^[\s\S]*<body[^>]*>/, '').replace(/<\/body>[\s\S]*$/, '').replace(/<div class="qr-controls">[\s\S]*?<\/div>/, ''), ''); return { html: html, opened: true, method: 'override' }; }
            catch (eO) { _warn('Quick Report PDF override failed — using the print window', eO); }
        }
        if (!_hasWin || typeof G.open !== 'function') {
            return { html: html, opened: false };
        }
        var w = null;
        try { w = G.open('', 'WTS_quickReport', 'width=820,height=1080'); }
        catch (e) { w = null; }
        if (!w) {
            _warn('Quick Report popup blocked — returning HTML for caller');
            return { html: html, opened: false };
        }
        try {
            w.document.open();
            w.document.write(html);
            w.document.close();
            // Trigger print after a tick so the document is parsed
            try {
                w.setTimeout(function () {
                    try { w.focus(); w.print(); } catch (e) {}
                }, 250);
            } catch (e) {}
        } catch (e) {
            _err('Quick Report write failed', e);
        }
        return { html: html, opened: true, win: w };
    }

    // ───────────────────────────────────────────────────────────────
    // Mount the "Quick Report" button
    // ───────────────────────────────────────────────────────────────
    function renderQuickReportButton(container) {
        if (!_hasDoc || !container || !('innerHTML' in container)) return;
        var existing = (container.querySelector)
            ? container.querySelector('[data-wts-qr-btn="1"]') : null;
        if (existing) return;
        var btn = document.createElement('button');
        btn.setAttribute('type', 'button');
        btn.setAttribute('data-wts-qr-btn', '1');
        btn.className = 'wts-b wts-b--l wts-b--qr';
        btn.innerHTML = 'Quick Report';
        btn.title = 'Generate a single-PDF aggregated summary of every calculator that has been run.';
        btn.addEventListener('click', function () {
            try { generate(); }
            catch (e) { _err('Quick Report button click failed', e); }
        });
        try { container.appendChild(btn); container.classList.add('wts-m', 'wts-qr'); } catch (e) {}
        // Template picker (host WTS_reportTemplates: daily / final / user templates).
        var tpl = document.createElement('button');
        tpl.setAttribute('type', 'button');
        tpl.setAttribute('data-wts-qr-tpl', '1');
        tpl.setAttribute('aria-label', 'Report templates');
        tpl.setAttribute('aria-haspopup', 'dialog');
        tpl.className = 'wts-b wts-b--r wts-b--qr';
        tpl.innerHTML = '<span class="wts-ar">&#9662;</span><span class="wts-w">Templates…</span>';   // the word only in the narrow panel of the header
        tpl.title = 'Report templates — daily or final well-test report, or your own template.';
        tpl.addEventListener('click', function () {
            try {
                if (G.WTS_reportTemplates && typeof G.WTS_reportTemplates.openPicker === 'function') G.WTS_reportTemplates.openPicker();
                else generate();
            } catch (e) { _err('Report templates button click failed', e); }
        });
        try { container.appendChild(tpl); } catch (e) {}
    }

    // ───────────────────────────────────────────────────────────────
    // Publish public API
    // ───────────────────────────────────────────────────────────────
    G.WTS_quickReport = {
        generate:           generate,
        preview:            preview,
        setModules:         setModules,
        getModules:         getModules,
        availableModules:   availableModules
    };
    G.WTS_renderQuickReportButton = renderQuickReportButton;

    // ── Auto-mount into the page-header host (#wts_quick_report_host) ──
    (function _autoMountQuickReport() {
        if (!_hasDoc) return;
        function mount() {
            try {
                var host = G.document.getElementById('wts_quick_report_host');
                if (host && !host.getAttribute('data-mounted')) {
                    renderQuickReportButton(host);
                    host.setAttribute('data-mounted', '1');
                }
            } catch (e) { /* non-fatal */ }
        }
        if (G.document.readyState === 'loading' && G.document.addEventListener) {
            G.document.addEventListener('DOMContentLoaded', mount);
        } else {
            (G.setTimeout || setTimeout)(mount, 0);
        }
    })();

})();

// ─── END 30-quick-report ─────────────────────────────────────────────


// ═══════════════════════════════════════════════════════════════════════
// ─── BEGIN 50-a11y ───────────────────────────────────────────
// ═══════════════════════════════════════════════════════════════════════
// prism-build/50-a11y.js — accessibility layer + decimal-comma input (ROADMAP P10).
//
// Loaded in Round-6 (feature layer). Everything here is additive: it only adds
// ARIA attributes, tabindex values and keyboard handlers, and — when the user
// turns the setting on — rewrites a typed decimal comma to a point. It never
// changes a calculation.
//
// What it does (idempotent; re-run on page change, PRiSM tab/step change, unit
// switch, focus and — in a browser — DOM mutations under #pgBody):
//   • sidebar: role=button + roving tabindex (one Tab stop; ↑/↓/Home/End move,
//     Enter/Space open), aria-current="page" on the active page;
//   • tab strips (.tabs > .tab-btn, role=tablist): role=tab, aria-selected,
//     roving tabindex, ←/→/Home/End move and activate (WAI-ARIA APG "Tabs");
//   • click-only elements (dashboard tiles, [onclick] divs/spans): role=button,
//     tabindex=0, Enter/Space activate; icon-only buttons get an aria-label (their title when the text has no letters);
//   • titles of cards and result boxes (.card-title, .rbox-title): role=heading, level 3;
//   • form controls without an accessible name: the .fg-item label, or for a
//     table cell the column header + row label ("Choke → Heater, Length (ft)");
//     generated labels carry data-a11y-auto so reports ignore them and the next
//     pass refreshes them (unit labels change with the unit system);
//   • result containers (id …_res / …_result / …_results) get aria-live=polite;
//   • canvases / SVG diagrams without a label get role=img + a label from their
//     card heading (drawLineChart and the PRiSM plots add a data summary);
//   • decimal comma (setting, default off; localStorage 'wtspref_decimal_comma'
//     — deliberately not a wts_* key, so it is a device preference that does not
//     travel in project files): "12,5" typed or pasted into a numeric field is
//     read as 12.5. Only a single comma with digits after it and no point is
//     converted, so "1,500" becomes 1.5 while the setting is on (stated in the
//     toggle's tooltip). Since 4.7 the same setting drives the app's number
//     OUTPUT (host WTS_numFormat: 1234,5 with no thousands separator when on,
//     1,234.5 when off, never the browser locale), toggling it re-runs the page
//     like a unit switch, and a single-number field (type=number) also takes
//     a pasted / entered grouped
//     number in the app format ("1,234.5" off; "1 234,5" or "1.234,5" on).
//
// Public API: window.WTS_a11y = { apply(root?), name(el), decimalComma(on?),
//   parseNumber(str) }, window.WTS_parseNumber(str).
// References: WAI-ARIA Authoring Practices 1.2 (Tabs, Button, roving tabindex);
//   W3C Accessible Name and Description Computation 1.2; WCAG 2.2 SC 1.1.1,
//   1.3.1, 2.1.1, 2.4.1, 2.4.3, 2.4.7, 4.1.2, 4.1.3.

(function () {
    'use strict';
    var G = (typeof window !== 'undefined') ? window : globalThis;
    var _hasDoc = typeof document !== 'undefined' && !!document && typeof document.querySelectorAll === 'function';

    var AUTO = 'data-a11y-auto';
    var PREF_KEY = 'wtspref_decimal_comma';
    var CONTROL_SEL = 'input, select, textarea';
    var SKIP_TYPES = { hidden: 1, button: 1, submit: 1, reset: 1, image: 1 };
    var DEC_COMMA_RE = /^\s*([-+]?\d*),(\d+(?:[eE][-+]?\d+)?)\s*$/;

    // ── text helpers ─────────────────────────────────────────────────────
    function _clean(el) {
        if (!el) return '';
        var c;
        try { c = el.cloneNode(true); } catch (e) { return ''; }
        try {
            var rm = c.querySelectorAll('button, input, select, textarea, script, style, svg, .wts-help-icon, [aria-hidden="true"]');
            for (var i = 0; i < rm.length; i++) if (rm[i].parentNode) rm[i].parentNode.removeChild(rm[i]);
        } catch (e) { /* ignore */ }
        return String(c.textContent || '').replace(/\s+/g, ' ').trim();
    }
    function _short(s, n) { s = String(s || ''); return s.length > n ? s.slice(0, n - 1) + '…' : s; }
    function _attr(el, a) { return (el && el.getAttribute) ? (el.getAttribute(a) || '') : ''; }
    function _byId(id) { return _hasDoc ? document.getElementById(id) : null; }

    var _forMap = null;          // id → <label for> during a pass (one document scan, not one per control)
    // Accessible name, following the accname algorithm closely enough for our
    // markup: aria-labelledby → aria-label → <label for> / wrapping <label> →
    // content (buttons, links, role=button/tab) → title → placeholder / alt.
    function name(el) {
        if (!el || el.nodeType !== 1) return '';
        var lb = _attr(el, 'aria-labelledby');
        if (lb) {
            var s = lb.split(/\s+/).map(function (id) { var r = _byId(id); return r ? _clean(r) : ''; }).join(' ').trim();
            if (s) return s;
        }
        var al = _attr(el, 'aria-label').trim();
        if (al) return al;
        var tag = String(el.localName || el.tagName || '').toLowerCase();
        if (tag === 'input' || tag === 'select' || tag === 'textarea' || tag === 'meter' || tag === 'progress') {
            if (el.id) {
                var lf = null;
                if (_forMap) lf = _forMap[el.id] || null;
                else try { lf = document.querySelector('label[for="' + String(el.id).replace(/"/g, '\\"') + '"]'); } catch (e) { lf = null; }
                if (lf) { var t = _clean(lf); if (t) return t; }
            }
            var wrap = el.closest && el.closest('label');
            if (wrap) { var tw = _clean(wrap); if (tw) return tw; }
            if (tag === 'input' && /^(button|submit|reset)$/i.test(el.type || '')) { if (el.value) return String(el.value); }
        } else if (tag === 'img') {
            var alt = _attr(el, 'alt').trim(); if (alt) return alt;
        } else if (tag === 'button' || tag === 'a' || /^(button|tab|link|menuitem|option)$/.test(_attr(el, 'role'))) {
            var tc = String(el.textContent || '').replace(/\s+/g, ' ').trim();
            if (/[A-Za-z0-9À-ɏͰ-Ͽ]/.test(tc)) return tc;
        }
        var ti = _attr(el, 'title').trim(); if (ti) return ti;
        var ph = _attr(el, 'placeholder').trim(); if (ph) return ph;
        return '';
    }
    // Name from author markup only (ignores a label this layer generated earlier).
    function _authorName(el) {
        if (el.hasAttribute && el.hasAttribute(AUTO)) {
            var keep = el.getAttribute('aria-label');
            el.removeAttribute('aria-label');
            var n = name(el);
            if (keep != null) el.setAttribute('aria-label', keep);
            return n;
        }
        return name(el);
    }
    function _setAuto(el, attr, value) {
        if (!value) return;
        if (el.getAttribute(attr) !== value) el.setAttribute(attr, value);
        if (!el.hasAttribute(AUTO)) el.setAttribute(AUTO, '1');
    }

    // ── table cell → "row label, column header" ─────────────────────────
    function _colIndex(cell) {
        var row = cell.parentNode, idx = 0;
        var cells = row && row.children ? row.children : [];
        for (var i = 0; i < cells.length && cells[i] !== cell; i++) idx += Math.max(1, +cells[i].colSpan || 1);
        return idx;
    }
    function _cellAt(row, idx) {
        var cells = row.children || [], at = 0;
        for (var i = 0; i < cells.length; i++) {
            var span = Math.max(1, +cells[i].colSpan || 1);
            if (idx >= at && idx < at + span) return cells[i];
            at += span;
        }
        return null;
    }
    function _headerRow(table, ownRow) {
        var rows = table.rows || table.querySelectorAll('tr');
        if (table.tHead && table.tHead.rows && table.tHead.rows.length) return table.tHead.rows[table.tHead.rows.length - 1];
        for (var i = 0; i < rows.length; i++) {
            var r = rows[i];
            if (r === ownRow) return null;
            var ths = 0, all = 0;
            for (var k = 0; k < r.children.length; k++) { var t = String(r.children[k].localName || '').toLowerCase(); if (t === 'th') ths++; if (t === 'th' || t === 'td') all++; }
            if (all && ths === all) return r;
            if (i >= 2) return null;
        }
        return null;
    }
    function _tableName(ctl) {
        var cell = ctl.closest && ctl.closest('td, th');
        var table = cell && cell.closest('table');
        if (!cell || !table) return '';
        var row = cell.parentNode;
        var idx = _colIndex(cell);
        var col = '';
        var hr = _headerRow(table, row);
        if (hr && hr !== row) { var hc = _cellAt(hr, idx); if (hc) col = _clean(hc); }
        var rowLabel = '';
        var cells = row.children || [];
        for (var i = 0; i < cells.length; i++) {
            var c = cells[i];
            if (c === cell) break;
            if (c.querySelector && c.querySelector(CONTROL_SEL)) {
                // a select naming the row (e.g. a segment picker) labels the row
                var sel = c.querySelector('select');
                if (sel && i === 0 && sel.options && sel.selectedIndex >= 0 && sel.options[sel.selectedIndex]) {
                    rowLabel = String(sel.options[sel.selectedIndex].text || '').trim();
                    break;
                }
                continue;
            }
            var t = _clean(c);
            if (t) { rowLabel = t; break; }
        }
        // several controls in one cell (value + unit select): number them
        var inCell = cell.querySelectorAll(CONTROL_SEL), nth = '';
        if (inCell.length > 1) {
            for (var j = 0; j < inCell.length; j++) if (inCell[j] === ctl) nth = String(ctl.localName).toLowerCase() === 'select' ? ' (unit / option)' : (j ? ' (' + (j + 1) + ')' : '');
        }
        if (!rowLabel) {
            var ri = typeof row.rowIndex === 'number' && row.rowIndex >= 0 ? row.rowIndex : -1;
            if (hr && ri >= 0) { var hri = hr.rowIndex; if (typeof hri === 'number' && hri >= 0 && ri > hri) ri -= hri; }
            if (ri >= 0) rowLabel = 'Row ' + (ri + (hr ? 0 : 1));
        }
        if (!col) col = 'column ' + (idx + 1);
        return _short((rowLabel ? rowLabel + ', ' : '') + col + nth, 160);
    }

    function _contextHeading(el) {
        var box = el.closest && el.closest('.card, .rbox, .chart-wrap, section, [data-rp-block]');
        var guard = 0;
        while (box && guard++ < 6) {
            var h = box.querySelector && box.querySelector('.card-title, .rbox-title, h1, h2, h3, h4, h5, legend');
            if (h) { var t = _clean(h); if (t) return _short(t, 90); }
            box = box.parentNode && box.parentNode.closest ? box.parentNode.closest('.card, .rbox, .chart-wrap, section') : null;
        }
        var pt = _byId('pgTitle');
        return pt ? _short(_clean(pt), 90) : '';
    }
    function _humanId(id) {
        id = String(id || '').replace(/^[a-z0-9]{1,6}_/i, '');
        return id.replace(/[_-]+/g, ' ').replace(/([a-z])([A-Z])/g, '$1 $2').trim();
    }

    function _labelControl(ctl) {
        var type = String(ctl.type || '').toLowerCase();
        if (SKIP_TYPES[type] && String(ctl.localName).toLowerCase() === 'input') return;
        if (_authorName(ctl)) { if (ctl.hasAttribute(AUTO)) { ctl.removeAttribute('aria-label'); ctl.removeAttribute(AUTO); } return; }
        var label = '';
        var fg = ctl.closest && ctl.closest('.fg-item');
        if (fg && !(ctl.closest('table') && fg.contains(ctl.closest('table')))) {
            var l = fg.querySelector('label');
            var lt = l ? _clean(l) : '';
            if (lt) {
                var ctls = fg.querySelectorAll(CONTROL_SEL), k = 0;
                for (var i = 0; i < ctls.length; i++) if (ctls[i] === ctl) k = i;
                label = k === 0 ? lt : lt + (String(ctl.localName).toLowerCase() === 'select' ? ' — unit / option' : ' (' + (k + 1) + ')');
            }
        }
        if (!label && ctl.closest && ctl.closest('td, th')) label = _tableName(ctl);
        if (!label) {
            var prev = ctl.previousElementSibling;
            if (prev && /^(label|span|b|strong|small|div)$/i.test(prev.localName || '') && !prev.querySelector(CONTROL_SEL)) {
                var pt = _clean(prev); if (pt && pt.length <= 80) label = pt;
            }
        }
        if (!label && type === 'file') label = 'Choose file';
        if (!label) {
            var ctx = _contextHeading(ctl), hid = _humanId(ctl.id);
            label = (ctx && hid) ? ctx + ' — ' + hid : (hid || ctx || '');
        }
        _setAuto(ctl, 'aria-label', _short(label, 160));
    }

    // Icon-only native buttons: fall back to their title, then a symbol map.
    var ICONS = { '×': 'Remove', '✕': 'Close', '✖': 'Close', '☰': 'Menu', '↶': 'Undo', '↷': 'Redo',
        '↑': 'Move up', '↓': 'Move down', '▲': 'Move up', '▼': 'Move down', '+': 'Add', '−': 'Remove', '-': 'Remove',
        '⤢': 'Expand', '⛶': 'Full screen', '⟲': 'Reset', '↺': 'Reset', '⚙': 'Settings', '?': 'Help', 'i': 'Help',
        '▶': 'Play', '⏸': 'Pause', '■': 'Stop', '⏹': 'Stop', '‹': 'Back', '›': 'Next', '«': 'First', '»': 'Last' };
    // 6.3: a text without letters (⏸, ×10) says little by itself: the title is the name then ("Pause", "Speed, ×10")
    function _labelButton(b) {
        var tx = String(b.textContent || '').replace(/\s+/g, ' ').trim(), ti = b.getAttribute ? String(b.getAttribute('title') || '') : '';
        if (tx && !/[a-z]/i.test(tx) && /[a-z]/i.test(ti) && (!b.getAttribute('aria-label') || b.hasAttribute(AUTO)) && !b.getAttribute('aria-labelledby')) {
            _setAuto(b, 'aria-label', _short(/\d/.test(tx) && ti.indexOf(tx) === -1 ? ti + ', ' + tx : ti, 160)); return;
        }
        if (_authorName(b)) return;
        var tc = String(b.textContent || '').replace(/\s+/g, '').trim();
        var lab = ICONS[tc] || '';
        if (!lab) { var ctx = _contextHeading(b); lab = ctx ? ctx + ' — button' : ''; }
        if (lab) _setAuto(b, 'aria-label', lab);
    }

    // ── roving tabindex helpers ──────────────────────────────────────────
    function _rove(items, current) {
        for (var i = 0; i < items.length; i++) {
            var want = items[i] === current ? '0' : '-1';
            if (items[i].getAttribute('tabindex') !== want) items[i].setAttribute('tabindex', want);
        }
    }
    function _navButtons() { return _hasDoc ? Array.prototype.slice.call(document.querySelectorAll('#sidebar .nav-btn')) : []; }
    // Buttons the sidebar shows right now (accordion + hubs, v3.1): search hits while searching;
    // otherwise no hub members and, in a collapsed group, only the active button. ↑/↓ and the
    // single tab stop move over these only, so the tab stop is never on a hidden button.
    function _navShown(btns) {
        var sb = _byId('sidebar'), searching = !!(sb && sb.classList && sb.classList.contains('sb-searching'));
        return btns.filter(function (b) {
            var c = b.classList;
            if (!c) return true;
            if (c.contains('sb-hide')) return false;
            if (searching) return true;
            if (c.contains('nav-hub-member')) return false;
            var g = b.closest ? b.closest('.nav-group') : null;
            return !(g && g.classList && g.classList.contains('collapsed') && !c.contains('active'));
        });
    }
    function _syncSidebar() {
        var btns = _navButtons();
        if (!btns.length) return;
        var active = null;
        for (var i = 0; i < btns.length; i++) {
            var b = btns[i];
            if (b.getAttribute('role') !== 'button' && String(b.localName).toLowerCase() !== 'button') b.setAttribute('role', 'button');
            var on = b.classList && b.classList.contains('active');
            if (on) { active = active || b; if (b.getAttribute('aria-current') !== 'page') b.setAttribute('aria-current', 'page'); }
            else if (b.hasAttribute('aria-current')) b.removeAttribute('aria-current');
        }
        var shown = _navShown(btns), focused = document.activeElement;
        if (active && shown.indexOf(active) === -1) active = null;
        _rove(btns, shown.indexOf(focused) !== -1 ? focused : (active || shown[0] || btns[0]));
    }
    function _tabsOf(list) {
        var out = [], ch = list.children || [];
        for (var i = 0; i < ch.length; i++) {
            var c = ch[i];
            if ((c.classList && c.classList.contains('tab-btn')) || c.getAttribute('role') === 'tab') out.push(c);
        }
        return out;
    }
    function _syncTablist(list) {
        if (list.getAttribute('role') === 'tablist' && !list.getAttribute('aria-label') && !list.getAttribute('aria-labelledby')) list.setAttribute('aria-label', 'Views');      // a screen reader names the list before the tab
        var tabs = _tabsOf(list);
        if (tabs.length < 2) return;
        if (!list.getAttribute('role')) { list.setAttribute('role', 'tablist'); if (!list.getAttribute('aria-label')) list.setAttribute('aria-label', 'Views'); }
        var sel = null, byClass = false;
        for (var a = 0; a < tabs.length; a++) if (tabs[a].classList && tabs[a].classList.contains('active')) byClass = true;
        for (var i = 0; i < tabs.length; i++) {
            var t = tabs[i];
            if (t.getAttribute('role') !== 'tab') t.setAttribute('role', 'tab');
            // the .active class is the source of truth where the strip uses it, else aria-selected
            var on = byClass ? t.classList.contains('active') : t.getAttribute('aria-selected') === 'true';
            if (on && !sel) sel = t;
            var want = on ? 'true' : 'false';
            if (t.getAttribute('aria-selected') !== want) t.setAttribute('aria-selected', want);
        }
        var focused = _hasDoc ? document.activeElement : null;
        _rove(tabs, tabs.indexOf(focused) !== -1 ? focused : (sel || tabs[0]));
    }
    function _syncTabs(root) {
        var lists = (root || document).querySelectorAll('.tabs, [role="tablist"]');
        for (var i = 0; i < lists.length; i++) _syncTablist(lists[i]);
    }

    // ── the pass ─────────────────────────────────────────────────────────
    function apply(root) {
        if (!_hasDoc) return 0;
        var n = 0;
        try {
            _forMap = {};
            var fl = document.querySelectorAll('label[for]');
            for (var f = fl.length - 1; f >= 0; f--) _forMap[fl[f].getAttribute('for')] = fl[f];   // first label wins
            var sb = _byId('sidebar');
            if (sb && !sb.getAttribute('role')) { sb.setAttribute('role', 'navigation'); sb.setAttribute('aria-label', 'Calculators'); }
            _syncSidebar();
            var pg = _byId('pgBody');
            if (pg && !pg.hasAttribute('tabindex')) pg.setAttribute('tabindex', '-1');   // skip-link target
            var sf = _byId('saveFlash');
            if (sf && !sf.getAttribute('role')) { sf.setAttribute('role', 'status'); sf.setAttribute('aria-live', 'polite'); }
            var hdr = document.querySelector('.page-header');   // header controls live outside #pgBody
            if (hdr && root) _labelArea(hdr);
            root = root || document.body || document;
            _syncTabs(root);

            // click-only elements → buttons
            var clickables = root.querySelectorAll('.dash-card, [data-dc], [onclick]');
            for (var i = 0; i < clickables.length; i++) {
                var el = clickables[i], tag = String(el.localName || '').toLowerCase();
                if (/^(button|a|input|select|textarea|label|option|body|html|summary|tr|td|th|table|tbody|thead)$/.test(tag)) continue;
                if (el.id === 'sidebarOverlay' || (el.classList && el.classList.contains('sidebar-overlay'))) continue;
                if (el.querySelector && el.querySelector('button, a[href], input, select, textarea')) continue;   // a container, not a control
                if (!el.getAttribute('role')) el.setAttribute('role', 'button');
                if (!el.hasAttribute('tabindex')) el.setAttribute('tabindex', '0');
                if (el.classList && el.classList.contains('dash-card') && !_authorName(el)) {
                    var h = el.querySelector('h3, .dc-title');
                    if (h) _setAuto(el, 'aria-label', _clean(h));
                }
                n++;
            }
            // titles of cards and result boxes → headings (6.3), so a screen reader can go from box to box
            var heads = root.querySelectorAll('.card-title, .rbox-title');
            for (var q = 0; q < heads.length; q++) {
                var hd = heads[q];
                if (hd.getAttribute('role') || hd.hasAttribute('onclick') || /^(h[1-6]|button|summary|legend|label)$/.test(String(hd.localName).toLowerCase())) continue;
                hd.setAttribute('role', 'heading'); hd.setAttribute('aria-level', '3');
            }
            // native buttons without a name
            var btns = root.querySelectorAll('button, [role="button"]');
            for (var b = 0; b < btns.length; b++) _labelButton(btns[b]);
            // form controls
            var ctls = root.querySelectorAll(CONTROL_SEL);
            for (var c = 0; c < ctls.length; c++) { _labelControl(ctls[c]); n++; }
            // result areas → polite live regions (WCAG 4.1.3 status messages)
            var res = root.querySelectorAll('[id$="_res"], [id$="_result"], [id$="_results"], [data-wts-project-toolbar] [data-role="msg"]');
            for (var r = 0; r < res.length; r++) {
                var re = res[r], rt = String(re.localName || '').toLowerCase();
                if (rt === 'input' || rt === 'select' || rt === 'textarea' || rt === 'canvas') continue;
                if (!re.hasAttribute('aria-live')) re.setAttribute('aria-live', 'polite');
            }
            // canvases and diagrams → images with a name
            var imgs = root.querySelectorAll('canvas, svg');
            for (var m = 0; m < imgs.length; m++) {
                var im = imgs[m];
                if (im.getAttribute('aria-hidden') === 'true' || /^(presentation|none)$/.test(im.getAttribute('role') || '')) continue;
                if (String(im.localName).toLowerCase() === 'svg' && im.parentNode && im.parentNode.closest && im.parentNode.closest('button, a, svg, .nav-icon, [role="button"]')) continue;
                if (im.getAttribute('aria-label') || im.getAttribute('aria-labelledby')) continue;
                var ttl = '';
                if (String(im.localName).toLowerCase() === 'svg') { var te = im.querySelector('title'); ttl = te ? _clean(te) : ''; }
                var ctxh = _contextHeading(im);
                var kind = String(im.localName).toLowerCase() === 'svg' ? 'diagram' : 'chart';
                if (!im.getAttribute('role')) im.setAttribute('role', 'img');
                _setAuto(im, 'aria-label', ttl || (ctxh ? ctxh + ' ' + kind : kind.charAt(0).toUpperCase() + kind.slice(1)));
            }
            _renderDecimalToggle();
        } catch (e) {
            try { console.warn('[a11y] pass failed', e); } catch (_) { /* ignore */ }
        }
        _forMap = null;
        return n;
    }

    function _labelArea(area) {
        var c = area.querySelectorAll(CONTROL_SEL);
        for (var i = 0; i < c.length; i++) _labelControl(c[i]);
        var b = area.querySelectorAll('button');
        for (var j = 0; j < b.length; j++) _labelButton(b[j]);
    }
    function _applyPage() { apply(_byId('pgBody') || undefined); }

    // ── keyboard ─────────────────────────────────────────────────────────
    function _isNative(el) { return /^(button|a|input|select|textarea|summary)$/i.test(el.localName || ''); }
    function _move(list, cur, key) {
        var i = list.indexOf(cur);
        if (i === -1) return null;
        if (key === 'Home') return list[0];
        if (key === 'End') return list[list.length - 1];
        var d = (key === 'ArrowDown' || key === 'ArrowRight') ? 1 : -1;
        return list[(i + d + list.length) % list.length];
    }
    function _onKey(ev) {
        var t = ev.target;
        if (!t || t.nodeType !== 1 || ev.defaultPrevented || ev.altKey || ev.ctrlKey || ev.metaKey) return;
        var key = ev.key;
        // sidebar: ↑/↓/Home/End move the single tab stop
        if (t.classList && t.classList.contains('nav-btn') && t.closest && t.closest('#sidebar')) {
            if (key === 'ArrowDown' || key === 'ArrowUp' || key === 'Home' || key === 'End') {
                var nb = _move(_navShown(_navButtons()), t, key);
                if (nb) { ev.preventDefault(); _rove(_navButtons(), nb); try { nb.focus(); } catch (e) { /* ignore */ } }
                return;
            }
        }
        // tabs: ←/→/Home/End move and activate (automatic activation)
        if (t.getAttribute('role') === 'tab' && (key === 'ArrowLeft' || key === 'ArrowRight' || key === 'Home' || key === 'End')) {
            var list = t.parentNode ? _tabsOf(t.parentNode) : [];
            var nt = _move(list, t, key);
            if (nt) {
                ev.preventDefault();
                _rove(list, nt);
                try { nt.focus(); } catch (e) { /* ignore */ }
                try { nt.click(); } catch (e) { /* ignore */ }
                var nf = nt.id ? _byId(nt.id) : null;            // tab strip may have been re-rendered
                if (nf && nf !== nt) try { nf.focus(); } catch (e) { /* ignore */ }
            }
            return;
        }
        // Enter / Space on a non-native button
        if ((key === 'Enter' || key === ' ' || key === 'Spacebar') && !_isNative(t) && /^(button|tab|link|menuitem)$/.test(t.getAttribute('role') || '')) {
            if (t.isContentEditable) return;
            ev.preventDefault();
            try { t.click(); } catch (e) { /* ignore */ }
            return;
        }
        if (key === 'Escape') {
            var sb = _byId('sidebar'), ov = _byId('sidebarOverlay');
            if (ov && ov.classList && ov.classList.contains('show') && typeof G.closeMobileSidebar === 'function') {
                G.closeMobileSidebar();
                var burger = _byId('mobBurger'); if (burger) try { burger.focus(); } catch (e) { /* ignore */ }
            } else if (sb && sb.contains && sb.contains(t)) { /* nothing */ }
        }
    }

    // ── decimal comma ────────────────────────────────────────────────────
    function _prefGet() { try { return G.localStorage && G.localStorage.getItem(PREF_KEY) === '1'; } catch (e) { return false; } }
    function decimalComma(on) {
        if (on === undefined) return _prefGet();
        var was = _prefGet();
        try { if (on) (typeof WTS_lsSet === 'function' ? WTS_lsSet(PREF_KEY, '1', { raw: true }) : G.localStorage.setItem(PREF_KEY, '1')); else (typeof WTS_lsRemove === 'function' ? WTS_lsRemove(PREF_KEY) : G.localStorage.removeItem(PREF_KEY)); } catch (e) { /* storage blocked */ }   /* ls-raw: fallback */
        _renderDecimalToggle();
        if (was !== !!on) _fire(!!on);
        return !!on;
    }
    function _fire(on) {
        if (!_hasDoc || typeof document.dispatchEvent !== 'function' || typeof CustomEvent !== 'function') return;
        try { document.dispatchEvent(new CustomEvent('wts:number-format-changed', { detail: { decimalComma: !!on } })); } catch (e) { /* ignore */ }
        // every page already re-runs its shown results on a unit switch: the same pass re-formats them (4.7)
        try {
            var U = G.WTS_units, sys = (U && typeof U.getSystem === 'function') ? U.getSystem() : 'imperial';
            document.dispatchEvent(new CustomEvent('wts:unit-system-changed', { detail: { system: sys, previous: sys, numberFormat: true } }));
        } catch (e) { /* ignore */ }
    }
    // 4.7: strict app-format reader (host WTS_numFormat.parse) first — "1,234.5" (setting off) and "1 234,5" /
    // "1.234,5" (on) are one number; anything else keeps the old loose read (parseFloat after a decimal comma)
    function _strict(s) {
        var F = G.WTS_numFormat;
        if (F && typeof F.parse === 'function') return F.parse(s, _prefGet());
        return NaN;
    }
    function parseNumber(s) {
        if (typeof s === 'number') return s;
        s = String(s == null ? '' : s);
        var n = _strict(s);
        if (isFinite(n)) return n;
        if (_prefGet()) { var m = DEC_COMMA_RE.exec(s); if (m) s = m[1] + '.' + m[2]; }
        return parseFloat(s);
    }
    // one number only (not a list field such as "0,250,500")
    function _singleNumField(t) {
        if (!_numericField(t)) return false;
        // type=number only: a text field — even unit-tagged with inputmode=decimal — can hold a list ("0,250,500", wp_gl_qlist)
        return String(t.getAttribute('type') || 'text').toLowerCase() === 'number';
    }
    // grouped app-format text → plain number text, or null
    function _plainGrouped(v) {
        v = String(v == null ? '' : v).trim();
        if (!/[ \u00a0\u2009\u202f,.]/.test(v) || !/^[-+]?\d/.test(v)) return null;
        var on = _prefGet();
        var grouped = on ? /^[-+]?\d{1,3}(([ \u00a0\u2009\u202f]\d{3})+([.,]\d+)?|(\.\d{3})+,\d+|(,\d{3})+\.\d+)$/.test(v)
                         : /^[-+]?\d{1,3}((,\d{3})+(\.\d+)?|([ \u00a0\u2009\u202f]\d{3})+(\.\d+)?)$/.test(v);
        if (!grouped || (!on && /^[-+]?0\d*,/.test(v))) return null;      // "0,500" is no thousand: the box of 22-units.js asks
        var n = _strict(v);
        return isFinite(n) ? String(n) : null;
    }
    function _numericField(t) {
        if (!t || String(t.localName || '').toLowerCase() !== 'input') return false;
        if (t.hasAttribute && t.hasAttribute('data-no-decimal-comma')) return false;
        var ty = String(t.getAttribute('type') || 'text').toLowerCase();
        return ty === 'number' || ty === 'text' || ty === 'tel' || ty === '' || (ty === 'search' && t.getAttribute('inputmode') === 'decimal');
    }
    function _onValue(ev) {
        var t = ev.target;
        if (!_numericField(t)) return;
        var v = String(t.value == null ? '' : t.value);
        if (ev.type === 'change' && _singleNumField(t)) {
            var p = _plainGrouped(v);
            if (p !== null) { try { t.value = p; } catch (e) { /* ignore */ } return; }
        }
        if (!_prefGet()) return;
        var m = DEC_COMMA_RE.exec(v);
        if (m) { try { t.value = m[1] + '.' + m[2]; } catch (e) { /* ignore */ } }
    }
    function _insert(text) {
        try { return !!(document.execCommand && document.execCommand('insertText', false, text)); } catch (e) { return false; }
    }
    function _onKeyComma(ev) {
        if (ev.key !== ',' || ev.ctrlKey || ev.metaKey || ev.altKey) return;
        var t = ev.target;
        if (!t || String(t.getAttribute && t.getAttribute('type') || '').toLowerCase() !== 'number' || !_prefGet()) return;
        if (_insert('.')) ev.preventDefault();          // a number field would otherwise drop "12,5" to ""
    }
    function _onPaste(ev) {
        var t = ev.target;
        if (!_numericField(t)) return;
        var d = ev.clipboardData || G.clipboardData, s = '';
        try { s = d ? d.getData('text') : ''; } catch (e) { s = ''; }
        if (_singleNumField(t)) {
            var p = _plainGrouped(s);   // a pasted app result: "116,737" (off) / "116 737,5" (on) → one number (units-02)
            if (p !== null && _insert(p)) { ev.preventDefault(); return; }
        }
        if (!_prefGet()) return;
        var m = DEC_COMMA_RE.exec(String(s || ''));
        if (m && _insert(m[1] + '.' + m[2])) ev.preventDefault();
    }
    function _renderDecimalToggle() {
        if (!_hasDoc) return;
        var host = _byId('wts_unit_toggle_host');
        if (!host) return;
        var b = _byId('wts_dec_comma');
        if (!b) {
            b = document.createElement('button');
            b.type = 'button';
            b.id = 'wts_dec_comma';
            b.className = 'wts-dc';
            b.innerHTML = '<span>1,234.5</span><span>1234,5</span>';   // both forms, the one in use marked; one press changes over
            var h = document.createElement('div');
            h.className = 'wts-h';
            h.textContent = 'Numbers';
            b.setAttribute('title', 'Decimal comma: when on, results show 1234,5 (no thousands separator) and 12,5 typed or ' +
                'pasted into a number field is read as 12.5 (1,500 then means 1.5); when off, results show 1,234.5');
            b.addEventListener('click', function () { decimalComma(!_prefGet()); });
            try { host.appendChild(h); host.appendChild(b); } catch (e) { return; }
        }
        var on = _prefGet();
        b.setAttribute('aria-pressed', on ? 'true' : 'false');
        b.setAttribute('aria-label', on ? 'Decimal comma on: numbers shown as 1234,5' : 'Decimal comma off: numbers shown as 1,234.5');
    }

    // ── wiring ───────────────────────────────────────────────────────────
    // One-shot, coalescing scheduler (not polling): a full #pgBody pass after PRiSM
    // events, or — for DOM mutations — a pass over just the added subtrees.
    var _moTimer = null, _full = false, _roots = [];
    function _scheduleApply(roots) {
        if (Array.isArray(roots)) { for (var i = 0; i < roots.length && _roots.length < 200; i++) _roots.push(roots[i]); }
        else _full = true;
        if (_moTimer) return;
        _moTimer = setTimeout(function () {
            _moTimer = null;
            var full = _full || _roots.length >= 200, list = _roots;
            _full = false; _roots = [];
            if (full) { _applyPage(); return; }
            for (var k = 0; k < list.length; k++) {
                var r = list[k];
                if (!r || !r.isConnected && r.isConnected !== undefined) continue;
                if (r.matches && r.matches(CONTROL_SEL)) _labelControl(r);
                else if (r.querySelectorAll) apply(r);
            }
        }, 0);
    }
    function _labelOne(ev) {
        var t = ev.target;
        if (!t || t.nodeType !== 1) return;
        try {
            if (t.matches && t.matches(CONTROL_SEL)) _labelControl(t);
            else if (String(t.localName).toLowerCase() === 'button') _labelButton(t);
        } catch (e) { /* ignore */ }
    }
    function _init() {
        if (!_hasDoc || G.__wtsA11yWired) return;
        G.__wtsA11yWired = true;
        document.addEventListener('keydown', _onKey);
        document.addEventListener('keydown', _onKeyComma, true);
        document.addEventListener('paste', _onPaste, true);
        document.addEventListener('input', _onValue, true);
        document.addEventListener('change', _onValue, true);
        document.addEventListener('focusin', _labelOne);
        // after any click the tab strips / sidebar may have changed state
        document.addEventListener('click', function (ev) {
            var t = ev.target;
            if (!t || !t.closest) return;
            var list = t.closest('.tabs, [role="tablist"]');
            if (list) _syncTablist(list);
            if (t.closest('#sidebar .nav-group-label')) _syncSidebar();   // accordion: keep the tab stop on a shown button
            if (t.closest('#wts_skip_link')) {
                ev.preventDefault();
                var pg = _byId('pgBody');
                if (pg) { if (!pg.hasAttribute('tabindex')) pg.setAttribute('tabindex', '-1'); try { pg.focus(); } catch (e) { /* ignore */ } }
            }
        });
        // end of every host render(): label the new page now (synchronously)
        document.addEventListener('h2oil:pagechange', _applyPage);
        document.addEventListener('wts:unit-system-changed', _applyPage);
        // PRiSM re-renders tabs / panels in place: one coalesced pass after the burst
        if (typeof G.addEventListener === 'function') {
            ['prism:tab-open', 'prism:step-changed', 'prism:fit-updated', 'prism:dataset-loaded'].forEach(function (e) {
                G.addEventListener(e, function () { _scheduleApply(); });
            });
        }
        if (G.MutationObserver) {
            try {
                var pg = _byId('pgBody');
                if (pg) new G.MutationObserver(function (muts) {
                    var add = [];
                    for (var i = 0; i < muts.length; i++) {
                        var an = muts[i].addedNodes || [];
                        for (var j = 0; j < an.length; j++) if (an[j].nodeType === 1) add.push(an[j]);
                    }
                    if (add.length) _scheduleApply(add);
                }).observe(pg, { childList: true, subtree: true });
            } catch (e) { /* ignore */ }
        }
        apply();
    }
    if (_hasDoc) {
        if (document.readyState === 'loading' && typeof document.addEventListener === 'function') document.addEventListener('DOMContentLoaded', _init);
        else _init();
    }

    G.WTS_a11y = { apply: apply, name: name, decimalComma: decimalComma, parseNumber: parseNumber };
    G.WTS_parseNumber = parseNumber;
})();

// ─── END 50-a11y ─────────────────────────────────────────────

