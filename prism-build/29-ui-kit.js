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

// === SELF-TEST ===
(function () {
  'use strict';
  var G = (typeof window !== 'undefined') ? window : globalThis;
  ['WTS_ui', 'WTS_panes', 'WTS_sidebar', 'WTS_header', 'WTS_takeFrom'].forEach(function (n) { if (!G[n]) console.error('[ui-kit] ' + n + ' is missing'); });
})();
