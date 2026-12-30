/* ═══════════════════════════════════════
 * 49-calc-simview-kit.js — what the views of the well test spread have in common: window.WTS_simView.kit (no page; WTS_calcRegistry gets no entry)
 * ───────────────────────────────────────
 * A view (docs/VIEWS-PLAN.md) is one file of its own. It takes the model from the CAD file and everything round it from here, so that all
 * views look and work the same. How to build one, with an example: section 4 of the plan.
 *
 *   mount(el, o, def)     the whole frame of a view: row of switches, picture, panel, report, handle for the door. Most views need only this
 *   frame(el, o)          the same frame without a picture in it
 *   handle(base, over)    a complete handle for the door from the one of the CAD model (or null) and what the view does by itself
 *   T                     shapes for a panel: text, para, table, bar, curve, swatches. The same list is drawn on the page and in the report
 *   cx.onWell(rec, fn)    fn() when another well or project is there, while the view stands; cx.atEnd(fn) = when it goes, also when it never came to stand
 *   record(id, clean)     what a view keeps per well (key wts_simviews): valves as found, ratings
 *   past(o, ref, s), thin(points, n), span(points, least)    the readings of the last hour, fewer points of them, the scale for them
 *   picker(o), pop(o)     the control "which view" of the two pages, and its list
 *
 * Shapes are the lists of the CAD file: ['r', x, y, w, h, fill, line, width], ['t', x, y, text, size, weight, colour, 'start'|'middle'|'end'],
 * ['p', path, fill, line, width], ['b', x, y, w, h, colour, label, size, id] = a button (left out of the report).
 * Loading touches nothing. No timer. A listener on the document lives only while a list, or a record that is watched, is open.
 * ═══════════════════════════════════════ */
(function () {
'use strict';
var G = (typeof window !== 'undefined') ? window : globalThis;
var DOOR = G.WTS_simView = G.WTS_simView || { _q: [], register: function (d) { this._q.push(d); } };
if (DOOR.kit) return;
var INK = '#14191d', SOFT = '#3c444b', RULE = '#c9ced2', DARK = '#3f4a53', GROUND = '#fafbfb';
function CAD() { return DOOR.def('cad').lib; }
function isNum(v) { return typeof v === 'number' && isFinite(v); }
function isObj(v) { return !!v && typeof v === 'object' && !Array.isArray(v); }
function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
function words(s, n) { return String(s == null ? '' : s).replace(/[\u0000-\u001f\u007f]/g, ' ').slice(0, n || 200); }      // text of a user before it is kept: no control characters, not longer than n
function coarse() { try { return !!(G.matchMedia && G.matchMedia('(pointer:coarse)').matches); } catch (e) { return false; } }
function mk(doc, tag, cls, text) { var e = doc.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
function up(k) { return k.charAt(0).toUpperCase() + k.slice(1); }
// width of a text without asking the page for its layout; digits count as wide as 0
function measurer(doc) {
  var pen = doc.createElement('canvas').getContext('2d'), seen = {}, n = 0;
  return function (t, size, weight) { t = String(t); var f = (weight || 400) + ' ' + Math.round(size * 10) / 10 + 'px ' + CAD().FONT, k = f + t; if (seen[k] === undefined) { if (++n > 1500) { seen = {}; n = 0; } pen.font = f; var m = pen.measureText(t.replace(/\d/g, '0')); seen[k] = m && m.width > 0 ? m.width : t.length * size * 0.56; } return seen[k]; };
}

// ═══ 1 Shapes for a panel ═══════════════════════════════════════════════
// Every function gives {D: shapes, h: height}. x, y = upper left corner. measure = c.measure of the column that is drawn
var T = {
  text: function (x, y, t, o) { o = o || {}; var s = o.size || 13; return ['t', x, y + s * 0.92, String(t), s, o.weight || 400, o.col || SOFT, o.anchor || 'start']; },
  head: function (x, y, t, o) { return T.text(x, y, t, { size: (o && o.size) || 14, weight: 600, col: INK }); },
  // a text broken at spaces to the width w
  para: function (x, y, t, w, measure, o) {
    o = o || {}; var s = o.size || 13, lh = o.line || Math.round(s * 1.4), L = [], D = []; String(t).split(' ').forEach(function (q) { var n = L.length - 1, one = n >= 0 ? L[n] + ' ' + q : q; if (n >= 0 && measure(one, s, o.weight || 400) <= w) L[n] = one; else L.push(q); });
    if (o.most && L.length > o.most) { L = L.slice(0, o.most); while (L[o.most - 1].length > 1 && measure(L[o.most - 1] + ' …', s, o.weight || 400) > w) L[o.most - 1] = L[o.most - 1].slice(0, -1); L[o.most - 1] += ' …'; }
    L.forEach(function (q, i) { D.push(T.text(x, y + i * lh, q, { size: s, weight: o.weight, col: o.col, anchor: o.anchor })); }); return { D: D, h: L.length * lh, lines: L.length };
  },
  // o: {x, y, w, h, lo, hi, parts: [{from, to, col, text, ink}], marks: [{at, col, text, below}], ground, size}. Texts of a part only where they fit; texts of marks stand under the bar and never on each other
  bar: function (o, measure) {
    var lo = o.lo || 0, hi = o.hi === undefined ? 100 : o.hi, s = o.size || 12, D = [['r', o.x, o.y, o.w, o.h, o.ground || '#e6e9eb', '', 0]], X = function (v) { return o.x + clamp((v - lo) / ((hi - lo) || 1), 0, 1) * o.w; }, end = -1e9, more = 0;
    (o.parts || []).forEach(function (p) { if (!isNum(p.from) || !isNum(p.to) || p.to <= p.from) return; var a = X(p.from), b = X(p.to); D.push(['r', a, o.y, Math.max(1, b - a), o.h, p.col, '', 0]); if (p.text && measure(p.text, s, 600) + 10 <= b - a) D.push(['t', a + 5, o.y + o.h / 2 + s * 0.36, p.text, s, 600, p.ink || '#ffffff', 'start']); });
    (o.marks || []).filter(function (m) { return isNum(m.at); }).sort(function (a, b) { return a.at - b.at; }).forEach(function (m) { var x = X(m.at); D.push(['r', x - 1.5, o.y - 4, 3, o.h + 8, m.col || INK, '', 0]); if (!m.text) return; var w = measure(m.text, s, 400), a = clamp(x - w / 2, o.x, Math.max(o.x, o.x + o.w - w)); if (a < end + 8) return; end = a + w; more = Math.round(s * 1.7); D.push(['t', a, o.y + o.h + 6 + s, m.text, s, 400, SOFT, 'start']); });
    return { D: D, h: o.h + more + (more ? 4 : 0) };
  },
  // o: {x, y, w, h, pts: [{t, v}] (v null = a gap), t0, t1, lo, hi, col, width, dot, base, dash: short lines between points}
  curve: function (o) {
    var D = [], d = '', on = false, last = null, lo = o.lo, hi = o.hi, t0 = o.t0, t1 = o.t1, P = o.pts || [], r = function (v) { return Math.round(v * 10) / 10; }; if (o.base !== false) D.push(['p', 'M' + r(o.x) + ' ' + r(o.y + o.h) + 'h' + r(o.w), '', RULE, 1]);
    if (lo === undefined || hi === undefined) { var s = span(P); lo = s.lo; hi = s.hi; } if (t0 === undefined) t0 = P.length ? P[0].t : 0; if (t1 === undefined) t1 = P.length ? P[P.length - 1].t : 1;
    P.forEach(function (p) { if (!isNum(p.v) || p.t < t0 - 1e-9 || p.t > t1 + 1e-9) { on = false; return; } var x = r(o.x + (p.t - t0) / ((t1 - t0) || 1) * o.w), y = r(o.y + o.h - clamp((p.v - lo) / ((hi - lo) || 1), 0, 1) * o.h); d += (on ? 'L' : 'M') + x + ' ' + y; if (!on) d += 'h0'; on = true; last = [x, y]; });
    if (d) D.push(['p', d, '', o.col || '#1b5fa6', o.width || 1.8]); if (last && o.dot !== false) D.push(['p', 'M' + r(last[0] - 3) + ' ' + last[1] + 'a3 3 0 1 0 6 0a3 3 0 1 0 -6 0Z', o.col || '#1b5fa6', '#ffffff', 1.2]);
    return { D: D, h: o.h };
  },
  // o: {x, y, w, cols: [{w: share, align: 'start'|'end'|'middle'}], head: [texts], rows: [[text or {t, col, weight, swatch}]], size, line}
  table: function (o, measure) {
    var s = o.size || 12.5, lh = o.line || Math.round(s * 1.75), D = [], y = o.y, sum = o.cols.reduce(function (a, c) { return a + c.w; }, 0), at = [], x = o.x; o.cols.forEach(function (c) { var w = o.w * c.w / sum; at.push([x, w]); x += w; });
    function row(cells, bold, dim) { cells.forEach(function (c, i) { if (c == null || c === '') return; var q = isObj(c) ? c : { t: c }, a = o.cols[i].align || 'start', p = at[i], t = String(q.t == null ? '' : q.t), left = 0, room; if (q.swatch) { D.push(['r', p[0], y + (lh - 11) / 2, 11, 11, q.swatch, '#5d676e', 0.8]); left = 17; } room = p[1] - left - 6; if (measure(t, s, q.weight || (bold ? 600 : 400)) > room) { while (t.length > 1 && measure(t + '…', s, q.weight || (bold ? 600 : 400)) > room) t = t.slice(0, -1); t += '…'; } D.push(['t', a === 'end' ? p[0] + p[1] - 4 : a === 'middle' ? p[0] + p[1] / 2 : p[0] + left, y + lh / 2 + s * 0.36, t, s, q.weight || (bold ? 600 : 400), q.col || (dim ? SOFT : INK), a]); }); y += lh; }
    if (o.head) { row(o.head, true, true); D.push(['p', 'M' + o.x + ' ' + (y - 1) + 'h' + o.w, '', RULE, 1]); } (o.rows || []).forEach(function (r) { row(r); }); return { D: D, h: y - o.y };
  },
  // a list of colours with their names, in as many columns as fit: list [{col, text, line: true = a stroke}]
  swatches: function (x, y, w, list, measure, o) { o = o || {}; var s = o.size || 12.5, lh = o.line || 21, wide = list.reduce(function (a, q) { return Math.max(a, measure(q.text, s, 400)); }, 0) + 40, n = Math.max(1, Math.floor(w / wide)), D = []; list.forEach(function (q, i) { var X = x + (i % n) * wide, Y = y + Math.floor(i / n) * lh; if (q.line) D.push(['r', X, Y + lh / 2 - 3, 22, 6, q.col, '', 0]); else D.push(['r', X, Y + (lh - 13) / 2, 13, 13, q.col, '#5d676e', 0.8]); D.push(['t', X + (q.line ? 29 : 20), Y + lh / 2 + s * 0.36, q.text, s, 400, SOFT, 'start']); }); return { D: D, h: Math.ceil(list.length / n) * lh }; },
  // moves a list of shapes
  move: function (D, dx, dy) { return D.map(function (d) { d = d.slice(); if (d[0] === 'p') { d[1] = shift(d[1], dx, dy); } else { d[1] += dx; d[2] += dy; } return d; }); }
};
// a path of absolute and relative commands moved by dx, dy: M L H V are moved, small letters and arcs are not (they are relative in all shapes here)
function shift(p, dx, dy) { return p.replace(/([MLHV])([^A-Za-z]*)/g, function (a, c, n) { var v = n.trim().split(/[\s,]+/).map(Number), i; if (!n.trim()) return a; for (i = 0; i < v.length; i++) v[i] = Math.round((v[i] + (c === 'V' ? dy : c === 'H' ? dx : i % 2 ? dy : dx)) * 100) / 100; return c + v.join(' '); }); }

// ═══ 2 The past ═════════════════════════════════════════════════════════
// past(o, ref, seconds) → [{t: seconds before now (0 or less), v: field units or null}], oldest first, or null when nothing of this reading is kept. ref = a reading of WTS_simRig ('sep.p', 'lvl.v101')
function past(o, ref, seconds) { var a = null; try { a = o && typeof o.history === 'function' ? o.history(ref, seconds) : null; } catch (e) { a = null; } return a && a.length ? a : null; }
// at most about n points: of each piece of time the lowest and the highest one, so no peak is lost. Gaps stay gaps
function thin(P, n) {
  if (!P || P.length <= n) return P || []; var out = [], k = Math.max(1, Math.floor(n / 2)), i, j, step = P.length / k;
  for (i = 0; i < k; i++) { var a = Math.floor(i * step), b = Math.floor((i + 1) * step), lo = null, hi = null, gap = false; for (j = a; j < b; j++) { if (!isNum(P[j].v)) { gap = true; continue; } if (!lo || P[j].v < lo.v) lo = P[j]; if (!hi || P[j].v > hi.v) hi = P[j]; } if (gap) out.push({ t: P[a].t, v: null }); if (lo) { if (lo === hi) out.push(lo); else if (lo.t < hi.t) out.push(lo, hi); else out.push(hi, lo); } }
  var e = P[P.length - 1]; if (out[out.length - 1] !== e) out.push(e); return out;
}
// the scale of a small curve: its lowest and highest value, at least `least` apart (or 2 % of the value), so that a steady reading is a level line and not a mountain
function span(P, least) { var lo = 1e300, hi = -1e300; (P || []).forEach(function (p) { if (isNum(p.v)) { if (p.v < lo) lo = p.v; if (p.v > hi) hi = p.v; } }); if (hi < lo) return { lo: 0, hi: 1, none: true }; var m = Math.max(least || 0, Math.abs(hi + lo) * 0.01, 1e-9); if (hi - lo < m) { var c = (hi + lo) / 2; lo = c - m / 2; hi = c + m / 2; } return { lo: lo, hi: hi }; }

// ═══ 3 What a view keeps ════════════════════════════════════════════════
// Per well, in the key wts_simviews = {v: 1, <view>: {…}}. It is an ordinary key of the well: 29-multiwell changes it with the well and 29-project-save writes it into the project file.
// Nothing is written while it is read, and never without a press of the user. An empty record takes the key away again.
var KEY = 'wts_simviews', MOST = 24000;
function rawAll() { try { return G.localStorage ? G.localStorage.getItem(KEY) : null; } catch (e) { return null; } }
function readAll() { var t = rawAll(), o = null; if (!t || t.length > MOST * 4) return {}; try { o = JSON.parse(t); } catch (e) { return {}; } return isObj(o) ? o : {}; }
// record(id, clean) → {get(), set(changes), clear(), on(fn)}. clean(raw or null) → the record as the view uses it, whatever stood in the storage: every field checked, unknown ones dropped, never null
function record(id, clean) {
  var was, last = null; function get() { var t = rawAll(); if (t !== was || !last) { was = t; var a = readAll(); try { last = clean(isObj(a[id]) ? a[id] : null); } catch (e) { last = clean(null); } } return JSON.parse(JSON.stringify(last)); }
  function put(v) {
    var a = readAll(), txt, ok; a.v = 1; if (v) a[id] = v; else delete a[id];
    try { if (Object.keys(a).length < 2) { ok = typeof G.WTS_lsRemove === 'function' ? G.WTS_lsRemove(KEY) : (G.localStorage.removeItem(KEY), true); } else { txt = JSON.stringify(a); if (txt.length > MOST) return { ok: false, error: 'This is more than the view can keep for one well. Shorten a note or remove an entry.' }; ok = typeof G.WTS_lsSet === 'function' ? G.WTS_lsSet(KEY, txt) : (G.localStorage.setItem(KEY, txt), true); } } catch (e) { ok = false; }   // ls-raw: fallback when no host is loaded
    was = undefined; last = null; return ok === false ? { ok: false, error: 'This device could not save it: its storage is full or blocked.' } : { ok: true };
  }
  return { get: get, set: function (more) { var v = get(), k; for (k in more) v[k] = more[k]; return put(clean(v)); }, clear: function () { return put(null); }, any: function () { return isObj(readAll()[id]); },
    // fn() after another well, another project or an empty one; gives back the function that ends it (call it in dispose)
    on: function (fn) { var D = G.document, E = ['wts:well-changed', 'wts:project-loaded', 'wts:project-new'], f = function () { was = undefined; last = null; fn(); }; if (!D || !D.addEventListener) return function () {}; E.forEach(function (e) { D.addEventListener(e, f); }); return function () { E.forEach(function (e) { D.removeEventListener(e, f); }); }; } };
}
// The switches of a view stand on the device with the other preferences of the picture (options.picOpt of the two hosts): name = view + key, 'insideCut'. A value that is not in the list is the start value.
// groups: [{key, label, values: [[id, text, title]], multi, def}] → {cut: 'open', parts: {vessels: true, …}}
function values(id, groups, kept) {
  var out = {}; kept = kept || {}; groups.forEach(function (g) { var ids = g.values.map(function (v) { return v[0]; }), k = kept[id + up(g.key)]; if (isNum(k)) k = String(k); if (g.multi) { var on = typeof k === 'string' ? k.split(' ') : g.def || []; out[g.key] = {}; ids.forEach(function (v) { out[g.key][v] = on.indexOf(v) >= 0; }); } else out[g.key] = typeof k === 'string' && ids.indexOf(k) >= 0 ? k : g.def; }); return out;
}
function asText(g, v) { return g.multi ? g.values.map(function (q) { return q[0]; }).filter(function (q) { return v[q]; }).join(' ') || 'none' : v; }

// ═══ 4 A list that opens at a button ════════════════════════════════════
// pop(o) → {el, close()}. o: {at: the button, host: the element that carries it, items: [{head} | {id, label, desc, icon, hint, checked, why}], label, multi: stays open, pick(id, via), onClose(), light: on the picture, not on the page}
var openPop = null;
function pop(o) {
  if (openPop) openPop.close(); var doc = o.at.ownerDocument, box = mk(doc, 'div', 'svpop' + (o.light ? ' svpop--in' : '') + (o.icons ? ' svpop--big' : '')), P = { el: box, at: o.at }, bs = [], over = false, W = G.innerWidth || 1024, H = G.innerHeight || 768; pageCss(doc);
  box.setAttribute('role', 'menu'); box.setAttribute('aria-label', o.label || ''); box.setAttribute('data-rp-nosnap', ''); box.classList.add('rp-skip');
  function fill(items) {
    box.textContent = ''; bs = []; var part = box; items.forEach(function (q) {
      if (q.head) { part = mk(doc, 'div', 'svpop-g'); part.setAttribute('role', 'group'); part.setAttribute('aria-label', q.head); var h = mk(doc, 'div', 'svpop-h', q.head); h.setAttribute('aria-hidden', 'true'); part.appendChild(h); box.appendChild(part); return; }
      var b = mk(doc, 'button', 'svpop-r'); b.type = 'button'; b.tabIndex = -1; b.setAttribute('role', o.multi ? 'menuitemcheckbox' : 'menuitemradio'); b.setAttribute('aria-checked', q.checked ? 'true' : 'false'); b.setAttribute('data-v', q.id); if (q.why) b.setAttribute('aria-disabled', 'true');
      if (q.icon) { var s = mk(doc, 'span', 'svpop-i'); s.setAttribute('aria-hidden', 'true'); s.innerHTML = icon(q.icon); b.appendChild(s); } var t = mk(doc, 'span', 'svpop-t'); t.appendChild(mk(doc, 'b', '', q.label)); if (q.why || q.desc) t.appendChild(mk(doc, 'small', '', q.why || q.desc)); b.appendChild(t); part.appendChild(b); bs.push(b);
    });
    if (o.icons && box.firstChild && box.firstChild.childNodes.length > 5) box.classList.add('svpop--three');      // many views: two columns for the first kind, so the list needs no scrolling in a low window
  }
  function choose(b, via) { if (b.getAttribute('aria-disabled') === 'true') return; var id = b.getAttribute('data-v'); if (o.multi) { o.pick(id, via); if (over) return; b.setAttribute('aria-checked', b.getAttribute('aria-checked') === 'true' ? 'false' : 'true'); return; } P.close(via === 'key' || via === 'click'); o.pick(id, via); }
  function click(e) { var b = e.target.closest ? e.target.closest('.svpop-r') : null; e.stopPropagation(); if (b) choose(b, 'click'); }
  function key(e) {
    var k = e.key, i = bs.indexOf(doc.activeElement), n = bs.length; e.stopPropagation(); if (k === 'Escape') { e.preventDefault(); P.close(true); return; } if (k === 'Tab') { P.close(true); return; }
    if (k === 'Enter' || k === ' ') { e.preventDefault(); if (i >= 0) choose(bs[i], 'key'); return; }
    if (/^Arrow/.test(k)) i = (Math.max(i, 0) + (k === 'ArrowDown' || k === 'ArrowRight' ? 1 : n - 1)) % n; else if (k === 'Home') i = 0; else if (k === 'End') i = n - 1; else if (k.length === 1 && /\S/.test(k)) { var m = bs.filter(function (b) { return b.querySelector('b').textContent.charAt(0).toLowerCase() === k.toLowerCase(); }); if (m.length) i = bs.indexOf(m[(m.indexOf(bs[i]) + 1) % m.length]); else return; } else return; e.preventDefault(); if (bs[i]) bs[i].focus({ preventScroll: false });
  }
  function away(e) { if (!box.contains(e.target) && !o.at.contains(e.target)) P.close(); }
  function gone() { P.close(); }
  // under the button, or over it where there is more room; never outside the window (on the picture: outside its box), and in the iPhone app clear of the status bar and the home bar:
  // the style of the list carries the insets of the device as its scroll margin, which has no other use there
  function place() {
    var cs = G.getComputedStyle ? G.getComputedStyle(box) : null, ins = function (k) { var v = cs ? parseFloat(cs['scrollMargin' + k]) : 0; return v > 0 ? v + 4 : 0; }, a = o.at.getBoundingClientRect(), r, L = Math.max(8, ins('Left')), R = W - Math.max(8, ins('Right')), U = Math.max(8, ins('Top')), B = H - Math.max(8, ins('Bottom')), w, h, x, y; if (o.light) { r = o.host.getBoundingClientRect(); L = Math.max(L, r.left + 4); R = Math.min(R, r.right - 4); U = Math.max(U, r.top + 4); B = Math.min(B, r.bottom - 4); }
    box.style.maxWidth = Math.max(120, R - L) + 'px'; box.style.maxHeight = ''; r = box.getBoundingClientRect(); w = r.width; h = box.scrollHeight + 2; var under = B - a.bottom - 6, above = a.top - 6 - U; y = h <= under || under >= above ? a.bottom + 6 : Math.max(U, a.top - 6 - h); box.style.maxHeight = Math.max(90, y > a.top ? B - y : a.top - 6 - y) + 'px';
    x = clamp(a.left, L, Math.max(L, R - w)); box.style.left = x + 'px'; box.style.top = y + 'px'; r = box.getBoundingClientRect(); if (Math.abs(r.left - x) > 0.5 || Math.abs(r.top - y) > 0.5) { box.style.left = x - (r.left - x) + 'px'; box.style.top = y - (r.top - y) + 'px'; }      // the box that carries it may be moved itself
  }
  P.close = function (back) { if (over) return; over = true; openPop = null; doc.removeEventListener('pointerdown', away, true); G.removeEventListener('resize', gone); G.removeEventListener('blur', gone); if (box.parentNode) box.parentNode.removeChild(box); o.at.setAttribute('aria-expanded', 'false'); if (back && o.at.focus) o.at.focus({ preventScroll: true }); if (o.onClose) o.onClose(); };
  fill(o.items); box.addEventListener('click', click); box.addEventListener('keydown', key); doc.addEventListener('pointerdown', away, true); G.addEventListener('resize', gone); G.addEventListener('blur', gone);
  o.host.appendChild(box); o.at.setAttribute('aria-expanded', 'true'); place(); openPop = P; if (o.keys) { var f = bs.filter(function (b) { return b.getAttribute('aria-checked') === 'true'; })[0] || bs[0]; if (f) f.focus({ preventScroll: false }); } return P;
}
// a button that opens such a list: opens with a press, Enter, Space or the arrow down (then the focus goes into it)
function opener(b, make) {
  b.setAttribute('aria-haspopup', 'menu'); b.setAttribute('aria-expanded', 'false');
  function toggle(keys) { if (openPop && openPop.at === b) { openPop.close(true); return; } var o = make(); if (o) { o.at = b; o.keys = keys; pop(o); } }
  b.addEventListener('click', function (e) { toggle(e.detail === 0); }); b.addEventListener('keydown', function (e) { if (e.key === 'ArrowDown') { e.preventDefault(); e.stopPropagation(); toggle(true); } else if (e.key === 'Enter' || e.key === ' ') e.stopPropagation(); });
}
function icon(inner) { return '<svg viewBox="0 0 72 45" width="72" height="45" focusable="false"><path d="M0 0h72v45H0z" fill="#f1f3f4"/>' + inner + '</svg>'; }
// The rules of the list and of the control stand on the page, not in the sheet of the pictures: the control is there also while no picture is
var PAGECSS = '.svpop{position:fixed;left:0;top:0;z-index:1200;box-sizing:border-box;overflow:auto;overscroll-behavior:contain;scroll-margin:env(safe-area-inset-top,0px) env(safe-area-inset-right,0px) env(safe-area-inset-bottom,0px) env(safe-area-inset-left,0px);background:var(--bg2,#161b22);color:var(--text,#e6edf3);border:1px solid var(--border,#30363d);border-radius:8px;box-shadow:0 12px 32px rgba(0,0,0,.45);padding:6px;font-size:13px;line-height:1.3;-webkit-overflow-scrolling:touch}' +
  '.svpop-h{padding:6px 8px 3px;font-size:11px;font-weight:600;color:var(--text2,#8b949e)}.svpop-r{display:flex;align-items:center;gap:10px;width:100%;box-sizing:border-box;min-height:32px;padding:4px 8px;border:1px solid transparent;border-radius:6px;background:none;color:inherit;font:inherit;text-align:left;cursor:pointer}.svpop-r b{display:block;font-weight:600}.svpop-r small{display:block;font-size:12px;color:var(--text2,#8b949e);margin-top:1px}' +
  '.svpop-r:focus{outline:none}.svpop-r:focus-visible{outline:2px solid var(--focus,#58a6ff);outline-offset:-2px}.svpop-r[aria-checked=true]{border-color:var(--accent,#f0883e)}.svpop-r[aria-checked=true] b{color:var(--accent,#f0883e)}.svpop-r[aria-checked=true] b::after{content:" ✓"}.svpop-r[aria-disabled=true]{opacity:.55;cursor:default}.svpop-i{flex:none;width:72px;height:45px;border-radius:4px;overflow:hidden;border:1px solid var(--border,#30363d)}.svpop-i svg{display:block}.svpop-t{min-width:0}' +
  '.svpop--big{width:max-content;display:grid;grid-template-columns:repeat(2,296px);gap:0 6px;align-items:start}.svpop--big .svpop-r{padding:5px 8px 5px 5px;align-items:flex-start}@media (min-width:1000px){.svpop--three{grid-template-columns:repeat(3,282px)}.svpop--three .svpop-g:first-child{grid-column:span 2;display:grid;grid-template-columns:repeat(2,282px);gap:0 6px;align-items:start}.svpop--three .svpop-g:first-child .svpop-h{grid-column:1/-1}}@media (max-width:660px){.svpop--big{grid-template-columns:minmax(0,1fr);width:calc(100vw - 16px)}}@media (hover:hover){.svpop-r:not([aria-disabled=true]):hover{background:var(--bg4,#30363d)}}@media (pointer:coarse){.svpop-r{min-height:42px}}' +
  '.svpop--in{background:#fff;color:#14191d;border-color:#8c959c;border-radius:4px;box-shadow:0 6px 18px rgba(20,25,29,.25)}.svpop--in .svpop-r small{color:#3c444b}.svpop--in .svpop-r[aria-checked=true]{border-color:transparent}.svpop--in .svpop-r[aria-checked=true] b{color:#1b5fa6}@media (hover:hover){.svpop--in .svpop-r:not([aria-disabled=true]):hover{background:#e8f0f8}}' +
  '.svpick{white-space:nowrap;flex:none;display:inline-flex;align-items:center;gap:6px}.svpick svg{flex:none}.svpick>span{overflow:hidden;text-overflow:ellipsis}';
function pageCss(doc) { if (doc.getElementById && doc.getElementById('svkit-css')) return; var s = doc.createElement('style'); s.id = 'svkit-css'; s.textContent = PAGECSS; (doc.head || doc.documentElement).appendChild(s); }

// ═══ 5 Which view ═══════════════════════════════════════════════════════
var GLYPH = '<svg width="13" height="13" viewBox="0 0 13 13" aria-hidden="true" focusable="false"><path d="M.7.7h4.6v4.6H.7zM7.7.7h4.6v4.6H7.7zM.7 7.7h4.6v4.6H.7zM7.7 7.7h4.6v4.6H7.7z" fill="none" stroke="currentColor" stroke-width="1.3"/></svg>';
// the views that can be chosen now: [{head: '3D'}, {id, label, desc, icon, why}, …]. no3d = the reason why 3D cannot be shown, '' = it can
function choices(now, no3d) {
  var out = []; ['3d', '2d'].forEach(function (k) { var l = Array.prototype.filter.call(DOOR.list(k), function (q) { return q.ready; }); if (!l.length) return; out.push({ head: k === '3d' ? '3D' : '2D' }); l.forEach(function (q) { out.push({ id: q.id, label: q.label, desc: q.desc, icon: q.icon, checked: q.id === now, why: k === '3d' && no3d ? no3d : '' }); }); }); return out;
}
// picker(o) → {el: the button, refresh(), close()}. o: {doc, host(): the element that carries the list, now(): id of the view on show ('' = none of them), name(): what to write then, no3d(): reason or '', choose(id), cls}
function picker(o) {
  var doc = o.doc || G.document, b = mk(doc, 'button', 'svpick ' + (o.cls || '')), t = mk(doc, 'span'), sig = null; pageCss(doc); b.type = 'button'; b.innerHTML = GLYPH; b.appendChild(t); b.appendChild(doc.createTextNode('▾')); b.setAttribute('data-rp-nosnap', '');
  function label() { var d = DOOR.def(o.now()); return d ? d.label : o.name ? o.name() : 'View'; }
  function refresh() { var l = label(); if (l === sig) return; sig = l; t.textContent = l; b.setAttribute('aria-label', 'View: ' + l + '. Choose another one'); b.title = 'Choose how the spread is shown'; }
  opener(b, function () { if (b.getAttribute('aria-disabled') === 'true') return null; if (G.WTS_ui && G.WTS_ui.closeMenus) G.WTS_ui.closeMenus(); return { host: o.host(), items: choices(o.now(), o.no3d ? o.no3d() : ''), icons: true, label: 'Ways to look at the spread', pick: function (id) { o.choose(id); refresh(); } }; });
  refresh(); return { el: b, refresh: refresh, close: function () { if (openPop && openPop.at === b) openPop.close(); } };
}

// ═══ 6 The frame of a view ══════════════════════════════════════════════
// frame(el, o): row of switches on top, the picture, the panel. o: {id, name, groups (values() above), options, store(name, value), say: text at the right of the row,
//   foot: {title, cols: [{w: share of the width, min: px it needs, draw(w, c) → {D, h}, name}]}, press(id, via), change(key, value), size()}
// The panel stands under the picture; in a low wide box beside it; in a small box it is a sheet that a press opens. Its place is reserved: the picture never lies under it.
var BETWEEN = 24, PAD = 16;
function frame(el, o) {
  var doc = el.ownerDocument, F = { id: o.id, touch: coarse(), W: 0, H: 0 }, groups = o.groups || [], val = values(o.id, groups, o.options), measure = measurer(doc), foot = o.foot && o.foot.cols.length ? o.foot : null, over = false, mode = '', open = null, box = null, rowH = 0, was = { w: 0, h: [] }, watch = null, insets = null;
  var root = mk(doc, 'div', 'wsv svk rp-skip'), row = mk(doc, 'div', 'svk-row'), stage = mk(doc, 'div', 'svk-stage'), say = mk(doc, 'span', 'svk-say'), pane = foot ? mk(doc, 'section', 'svk-foot') : null, fh = null, body = null, cols = []; root.setAttribute('role', 'group'); root.setAttribute('aria-label', o.name); root.setAttribute('data-no-persist', ''); row.setAttribute('role', 'toolbar'); row.setAttribute('aria-label', o.name + ', switches');
  var sw = groups.map(function (g) { return group1(g); }); sw.forEach(function (s) { row.appendChild(s.el); }); row.appendChild(say); root.appendChild(row); root.appendChild(stage);
  if (foot) {
    fh = mk(doc, 'button', 'svk-fh'); fh.type = 'button'; fh.addEventListener('click', function () { open = !open; layout(true); if (o.store && mode !== 'sheet') o.store(o.id + 'Panel', open ? 'open' : 'shut'); }); body = mk(doc, 'div', 'svk-fb'); body.tabIndex = 0; body.setAttribute('role', 'region'); body.setAttribute('aria-label', foot.title || 'Panel'); pane.appendChild(fh); pane.appendChild(body); root.appendChild(pane);
    foot.cols.forEach(function (c) { var s = doc.createElementNS(CAD().NS, 'svg'), g = doc.createElementNS(CAD().NS, 'g'); s.setAttribute('role', 'group'); s.setAttribute('aria-label', c.name || foot.title || ''); s.appendChild(g); body.appendChild(s); cols.push({ c: c, s: s, g: g }); });
    pane.addEventListener('click', function (e) { var id = idOf(e.target); if (id && o.press) o.press(id, 'mouse'); }); pane.addEventListener('keydown', function (e) { var id = idOf(e.target); if (id && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); if (o.press) o.press(id, 'key'); } });
  }
  // The page listens to the keys of the running test and to every entry: nothing that is typed or pressed here goes on up to it. The picture itself answers its own keys
  row.addEventListener('keydown', quiet); if (pane) pane.addEventListener('keydown', quiet); function quiet(e) { if (e.key === 'Enter' || e.key === ' ' || /^Arrow|^Home$|^End$/.test(e.key)) e.stopPropagation(); }
  function idOf(n) { while (n && n !== pane) { var v = n.getAttribute && n.getAttribute('data-wsv'); if (v) return v; n = n.parentNode; } return ''; }

  // ── a group of switches: buttons side by side, or one button with a list where there is no room ──
  function group1(g) {
    var s = { g: g, el: mk(doc, 'div', 'svk-g'), small: false }, bs = {}, line = mk(doc, 'div', 'svk-seg'), one = mk(doc, 'button', 'svk-one'); line.setAttribute('role', g.multi ? 'group' : 'radiogroup'); line.setAttribute('aria-label', g.label); one.type = 'button';
    g.values.forEach(function (v) { var b = mk(doc, 'button', '', v[1]); b.type = 'button'; b.setAttribute('data-v', v[0]); if (v[2]) b.title = v[2]; if (!g.multi) b.setAttribute('role', 'radio'); bs[v[0]] = b; line.appendChild(b); });
    // there(value) → false: this value does not exist in the spread of now and is left out (a stop at an item that is out). Without it every value is there
    function here() { return g.there ? g.values.filter(function (v) { return g.there(v[0]) !== false; }) : g.values; } s.sig = function () { return g.there ? here().map(function (v) { return v[0]; }).join() : ''; };
    s.full = function () { return here().reduce(function (a, v) { return a + Math.ceil(measure(v[1], 12.5, 500)) + 23; }, 1); }; s.short = function () { return Math.ceil(measure(name(), 12.5, 500)) + 24; };
    function name() { if (!g.multi) return (g.values.filter(function (v) { return v[0] === val[g.key]; })[0] || ['', ''])[1] + ' ▾'; return g.label + ' ' + g.values.filter(function (v) { return val[g.key][v[0]]; }).length + ' ▾'; }
    s.show = function () { var tab = null, in1 = g.there ? here() : null; if (in1 && line.childNodes.length !== in1.length || in1 && in1.some(function (v, i) { return line.childNodes[i] !== bs[v[0]]; })) { line.textContent = ''; in1.forEach(function (v) { line.appendChild(bs[v[0]]); }); } g.values.forEach(function (v) { var b = bs[v[0]], on = g.multi ? val[g.key][v[0]] : val[g.key] === v[0], why = g.why ? g.why(v[0]) : ''; b.className = on ? 'on' : ''; b.setAttribute(g.multi ? 'aria-pressed' : 'aria-checked', on ? 'true' : 'false'); if (why) { b.setAttribute('aria-disabled', 'true'); b.title = why; } else { b.removeAttribute('aria-disabled'); b.title = v[2] || ''; } if (on && !tab) tab = b; b.tabIndex = -1; }); (tab || bs[g.values[0][0]]).tabIndex = 0; one.textContent = name(); one.setAttribute('aria-label', g.label + ': ' + (g.multi ? g.values.filter(function (v) { return val[g.key][v[0]]; }).map(function (v) { return v[1]; }).join(', ') || 'none' : name().slice(0, -2))); };
    s.fold = function (yes) { if (s.small === yes && s.el.firstChild) return; s.small = yes; s.el.textContent = ''; s.el.appendChild(yes ? one : line); };
    function pick(id) { if (g.why && g.why(id)) return; F.set(g.key, id); }
    line.addEventListener('click', function (e) { var b = e.target.closest ? e.target.closest('button') : null; if (b) pick(b.getAttribute('data-v')); });
    line.addEventListener('keydown', function (e) { var d = /^Arrow(Right|Down)$/.test(e.key) ? 1 : /^Arrow(Left|Up)$/.test(e.key) ? -1 : 0, k = here().map(function (v) { return bs[v[0]]; }), i = k.indexOf(doc.activeElement), n = 0; if (!d || i < 0) return; e.preventDefault(); do { i = (i + d + k.length) % k.length; } while (!g.multi && k[i].getAttribute('aria-disabled') === 'true' && ++n < k.length); if (!g.multi) pick(k[i].getAttribute('data-v')); k[i].tabIndex = 0; k[i].focus(); });
    opener(one, function () { return { host: root, light: true, multi: g.multi, label: g.label, items: here().map(function (v) { return { id: v[0], label: v[1], desc: g.desc ? g.desc(v[0]) : '', checked: g.multi ? val[g.key][v[0]] : val[g.key] === v[0], why: g.why ? g.why(v[0]) : '' }; }), pick: pick }; });
    s.show(); return s;
  }
  // ── sizes ──
  function sized(w) {      // the columns side by side when they fit, else one under the other → [{w, x}], stacked
    var need = cols.reduce(function (a, c) { return a + (c.c.min || 220); }, 0) + BETWEEN * (cols.length - 1), room = w - 2 * PAD, sum = cols.reduce(function (a, c) { return a + (c.c.w || 1); }, 0), free = room - BETWEEN * (cols.length - 1), out = [], rest; if (need > room) return { stack: true, list: cols.map(function () { return { w: Math.max(120, room) }; }) };
    out = cols.map(function (c) { return { w: free * (c.c.w || 1) / sum }; }); rest = 0; out.forEach(function (q, i) { var m = cols[i].c.min || 220; if (q.w < m) { rest += m - q.w; q.w = m; q.low = true; } }); if (rest) { var big = out.filter(function (q) { return !q.low; }), s2 = big.reduce(function (a, q) { return a + q.w; }, 0); big.forEach(function (q) { q.w -= rest * q.w / s2; }); } return { stack: false, list: out };
  }
  function draw1(c, w, report) { var r = null; try { r = c.c.draw(w, { measure: measure, touch: F.touch && !report, report: !!report, button: F.touch ? 40 : 28 }); } catch (e) { try { console.warn('[' + o.name + '] panel', e); } catch (x) {} } return r && r.D ? r : { D: [], h: 0 }; }
  function layout(force) {
    if (over) return; var w = Math.round(el.clientWidth || 0), h = Math.round(el.clientHeight || 0); if (w < 2 || h < 2) return; var changed = w !== F.W || h !== F.H; if (!changed && !force) return; F.W = w; F.H = h; F.touch = coarse();
    // the row: one group after the other becomes a list, the last first
    var room = w - 20, sum = function () { return sw.reduce(function (a, s) { return a + (s.small ? s.short() : s.full()) + 10; }, -10); }, i; rowH = sw.length ? (F.touch ? 50 : 38) : 0; row.style.height = rowH + 'px'; row.style.display = rowH ? '' : 'none'; sw.forEach(function (s) { s.fold(false); }); for (i = sw.length - 1; i >= 0 && sum() > room; i--) sw[i].fold(true); sayFits();
    var m = !foot ? 'none' : h < 430 && w >= 860 ? 'side' : w < 620 || h < 430 ? 'sheet' : 'foot'; if (m !== mode) { mode = m; root.setAttribute('data-foot', m); open = m === 'sheet' ? false : m === 'none' ? false : !(o.options && o.options[o.id + 'Panel'] === 'shut'); was = { w: 0, h: [] }; }
    if (changed) was = { w: 0, h: [] }; panel(); if (o.size) o.size(F.stageSize());
  }
  function sayFits() { var room = F.W - 20 - sw.reduce(function (a, s) { return a + (s.small ? s.short() : s.full()) + 10; }, 0); say.style.display = say.textContent && measure(say.textContent, 13, 600) + 6 <= room ? '' : 'none'; }
  var FHEAD = 0, place = { x: 0, y: 0, w: 0, h: 0 };
  function panel() {
    var w = F.W, h = F.H, s = { x: 0, y: rowH, w: w, h: h - rowH }; if (foot) {
      FHEAD = F.touch ? 40 : 28; fh.style.height = FHEAD + 'px'; fh.setAttribute('aria-expanded', open ? 'true' : 'false'); fh.textContent = (open ? '▾ ' : '▴ ') + (foot.title || 'Panel'); body.style.display = open ? '' : 'none';
      var pw = mode === 'side' ? Math.round(clamp(w * 0.31, 300, 400)) : w, high = open ? fill(pw) : 0, most = mode === 'sheet' ? Math.round((h - rowH) * 0.62) : mode === 'side' ? h - rowH : Math.round((h - rowH) * 0.44), ph = Math.min(most, FHEAD + high + (open ? 8 : 0)); if (mode === 'side') ph = open ? h - rowH : FHEAD; else if (mode === 'sheet' && open) ph = Math.min(most, FHEAD + high + 8);
      pane.style.width = (mode === 'side' && !open ? 150 : pw) + 'px'; pane.style.height = ph + 'px'; body.style.height = Math.max(0, ph - FHEAD) + 'px'; if (mode === 'side') { if (open) s.w = w - pw; } else s.h = Math.max(40, h - rowH - (mode === 'sheet' ? FHEAD : ph));      // an open sheet lies over the picture; it is asked for and goes with a press
    }
    place = s; stage.style.left = s.x + 'px'; stage.style.top = s.y + 'px'; stage.style.width = s.w + 'px'; stage.style.height = s.h + 'px';
  }
  function fill(pw) { var L = sized(pw), y = 6, x = PAD, high = 0; if (was.w !== pw) was = { w: pw, h: [] }; cols.forEach(function (c, i) { var w = Math.floor(L.list[i].w), r = draw1(c, w); was.h[i] = Math.max(was.h[i] || 0, Math.ceil(r.h)); CAD().svgPaint(c.g, r.D); var box1 = [w, was.h[i] + 4, x, y].join(); if (c.box !== box1) { c.box = box1; c.s.setAttribute('width', w); c.s.setAttribute('height', was.h[i] + 4); c.s.style.left = x + 'px'; c.s.style.top = y + 'px'; } if (L.stack) { y += was.h[i] + 18; high = y; } else { x += w + BETWEEN; high = Math.max(high, was.h[i] + 12); } }); return high; }      // a column keeps the height it once had, so the picture does not jump while numbers change
  // ── for the view ──
  F.root = root; F.stage = stage; F.el = el; F.measure = measure; F.val = val;
  F.stageSize = function () { return { x: place.x, y: place.y, w: place.w, h: place.h, mode: mode, open: open }; };
  F.set = function (key, id) { var g = groups.filter(function (q) { return q.key === key; })[0]; if (!g || !g.values.some(function (v) { return v[0] === id; })) return false; if (g.multi) val[key][id] = !val[key][id]; else { if (val[key] === id) return true; val[key] = id; } if (o.store) o.store(o.id + up(key), asText(g, val[key])); F.show(); if (o.change) o.change(key, id); return true; };
  // a switch from outside by its kept name ('insideCut'), without writing it down again: for the page, tests and the bench → false = not one of ours
  F.take = function (name, v) { var g = groups.filter(function (q) { return o.id + up(q.key) === name; })[0], q = {}; if (!g) return false; q[name] = v; q = values(o.id, [g], q)[g.key]; if (g.multi) for (var k in q) val[g.key][k] = q[k]; else val[g.key] = q; F.show(); if (o.change) o.change(g.key, null); return true; };
  var there = ''; F.show = function () { sw.forEach(function (s) { s.show(); }); var now = sw.map(function (s) { return s.sig(); }).join(''); if (now !== there) { there = now; layout(true); } else sayFits(); };                                                         // the switches again (a reason came or went)
  F.say = function (t) { t = t || ''; if (say.textContent !== t) { if (say.firstChild && t) say.firstChild.nodeValue = t; else say.textContent = t; sayFits(); } };
  F.refresh = function () { if (over || !foot || !open || F.W < 2) return; var a = was.h.join(); fill(mode === 'side' ? parseFloat(pane.style.width) : F.W); if (was.h.join() !== a) { panel(); if (o.size) o.size(F.stageSize()); } };      // the panel again: after the state has changed
  F.layout = function () { layout(false); };
  F.openFoot = function (yes) { if (foot && open !== yes) { open = yes; layout(true); } };
  // insets of the page, for the picture inside: boxes that lie over it, counted from its own corner
  F.inside = function (i) { insets = i || insets || {}; var q = insets, s = place, c = q.card, cut = function (b) { return b && b.w && b.x < s.x + s.w && b.x + b.w > s.x && b.y < s.y + s.h && b.y + b.h > s.y ? { x: b.x - s.x, y: b.y - s.y, w: b.w, h: b.h } : null; }; return { top: Math.max(0, (q.top || 0) - s.y), bottom: Math.max(0, (q.bottom || 0) - (F.H - s.y - s.h)), left: q.left || 0, right: Math.max(0, (q.right || 0) - (F.W - s.x - s.w)), card: cut(c), keep: (q.keep || []).map(cut).filter(Boolean) }; };
  F.corner = function () { return { right: Math.max(0, F.W - place.x - place.w), bottom: Math.max(0, F.H - place.y - place.h) }; };      // where the lower right corner of the picture itself is: the page puts its own buttons there
  // the panel in the report: all columns side by side, 1600 wide
  F.footHigh = function (w) { if (!foot) return 0; var L = sized(w || 1600); return Math.ceil(cols.reduce(function (a, c, i) { return Math.max(a, draw1(c, Math.floor(L.list[i].w), true).h); }, 0)) + 40; };
  F.footInk = function (x, b) { if (!foot) return; var L = sized(b.w), at = PAD; CAD().inkPaint(x, [['r', 0, 0, b.w, b.h, GROUND, '', 0], ['p', 'M0 0.5H' + b.w, '', RULE, 1]]); cols.forEach(function (c, i) { var w = Math.floor(L.list[i].w); CAD().inkPaint(x, draw1(c, w, true).D, at, 16); at += w + BETWEEN; }); };
  // a box over the view with fields of its own (check list, table of ratings). make(body, done) fills it with elements; done() closes it
  F.box = function (q) {
    F.shut(); var from = doc.activeElement, b = mk(doc, 'div', 'svk-box'), h = mk(doc, 'div', 'svk-bh'), x = mk(doc, 'button', 'svk-x', '×'), c = mk(doc, 'div', 'svk-bb'); b.setAttribute('role', 'dialog'); b.setAttribute('aria-modal', 'true'); b.setAttribute('aria-label', q.title); b.setAttribute('data-rp-nosnap', ''); h.appendChild(mk(doc, 'b', '', q.title)); x.type = 'button'; x.setAttribute('aria-label', 'Close'); h.appendChild(x); b.appendChild(h); b.appendChild(c); if (q.wide) b.classList.add('is-wide');
    ['input', 'change', 'click', 'pointerdown', 'wheel'].forEach(function (n) { b.addEventListener(n, function (e) { e.stopPropagation(); }); }); x.addEventListener('click', function () { F.shut(); });
    b.addEventListener('keydown', function (e) { e.stopPropagation(); if (e.key === 'Escape') { e.preventDefault(); F.shut(); return; } if (e.key !== 'Tab') return; var f = Array.prototype.filter.call(b.querySelectorAll('button,input,select,textarea,[tabindex="0"]'), function (n) { return !n.disabled; }), i = f.indexOf(doc.activeElement); if (f.length && (e.shiftKey ? i <= 0 : i === f.length - 1)) { e.preventDefault(); f[e.shiftKey ? f.length - 1 : 0].focus(); } });
    root.appendChild(b); box = { el: b, from: from, end: q.onClose }; q.make(c, F.shut); (c.querySelector('input,select,textarea,button') || x).focus({ preventScroll: true }); return c;
  };
  F.shut = function () { if (!box) return; var b = box; box = null; if (b.el.parentNode) b.el.parentNode.removeChild(b.el); if (b.end) b.end(); if (b.from && b.from.focus && root.contains(b.from)) b.from.focus({ preventScroll: true }); };
  F.hasBox = function () { return !!box; };
  F.end = function () { if (over) return; F.shut(); over = true; if (openPop && root.contains(openPop.at)) openPop.close(); if (watch) watch.disconnect(); if (root.parentNode) root.parentNode.removeChild(root); };
  el.appendChild(root); layout(true); if (typeof G.ResizeObserver === 'function') { watch = new G.ResizeObserver(function () { layout(false); }); watch.observe(el); }
  return F;
}

// ═══ 7 The handle, the report picture, the whole view ═══════════════════
var FREE = { views: [], overlays: [], labels: [], quality: [], orbit: false, zoom: false, options: [], shows: [], live: true };
var REST = { focus: function () { return false; }, view: function () { return false; }, fit: function () { return false; }, zoomBy: function () { return false; }, setOverlay: function () { return false; }, setLabels: function () { return false; }, setQuality: function () { return false; }, setAutoOrbit: function () { return false; }, setOption: function () { return false; }, snapshot: function () { return null; },
  legend: function () { return { mode: 'phase', min: 0, max: 0, unit: '', stops: [], services: [], signs: [] }; } };
// handle(base, over): base = a handle of the CAD model or null; over = the methods this view does itself, and caps / stats that differ
function handle(base, over) {
  var h = {}, dead = false, caps = {}, k; DOOR.METHODS.forEach(function (m) { h[m] = over[m] ? over[m] : base ? function () { return base[m].apply(base, arguments); } : REST[m] || function () {}; });
  for (k in FREE) caps[k] = FREE[k]; if (base) for (k in base.caps) caps[k] = base.caps[k]; for (k in (over.caps || {})) caps[k] = over.caps[k]; h.caps = caps; if (over.corner) h.corner = over.corner; if (over.peek || base && base.peek) h.peek = over.peek || function () { return base.peek(); };
  var end = over.dispose; h.dispose = function () { if (dead) return; dead = true; if (end) end(); if (base) base.dispose(); };
  Object.defineProperty(h, 'disposed', { enumerable: true, get: function () { return dead; } }); Object.defineProperty(h, 'compilePending', { enumerable: true, get: function () { return base ? base.compilePending : over.pending ? over.pending() : 0; } }); Object.defineProperty(h, 'stats', { enumerable: true, get: function () { return base ? base.stats : over.stats || {}; } }); h.base = base; if (base && base.api) h.api = base.api; return h;
}
// the line of a report picture that says what it is: source and test time. view = WTS_simRig.view
function stamp(view) { var p = view.page, when = new Date(), b = [view.src === 'live' ? 'Modbus data' : view.src === 'none' ? 'No data yet' : 'Simulator']; if (view.src === 'sim') { b.push('test time ' + p.clock, p.running ? 'running' : 'paused'); if (p.invalid) b.push('inputs not valid, last valid flow'); } b.push(when.toLocaleDateString('en-GB') + ' ' + when.toTimeString().slice(0, 5)); return b.join(' · '); }
function rigNow(o) { var l = o.getLive(); return G.WTS_simRig.view(l ? null : o.getState(), l ? { live: l } : undefined); }
// a report picture of 2400 × 1500 with the head all pictures have. paint(x, {w: 1600, h}, view) draws below it, in units of 1600 → address of the PNG
function sheet(doc, o, title, paint) {
  var c = doc.createElement('canvas'), x, v = rigNow(o); c.width = 2400; c.height = 1500; x = c.getContext('2d'); x.fillStyle = '#ffffff'; x.fillRect(0, 0, 2400, 1500); x.scale(1.5, 1.5);
  CAD().inkPaint(x, [['t', 20, 27, 'Surface well test spread: ' + title, 17, 700, INK, 'start'], ['t', 1580, 27, stamp(v), 13.5, 400, SOFT, 'end'], ['p', 'M20 38H1580', '', RULE, 1]]); x.save(); x.translate(0, 44); paint(x, { w: 1600, h: 956 }, v); x.restore(); return c.toDataURL('image/png');
}
// mount(el, o, def) → Promise of a complete handle.
//   def: {id, name, groups, foot, say(view, cx), change(key, value, cx), press(id, via, cx), and one of
//     look(cx)     → a look for the CAD model (docs/VIEWS-PLAN.md 4.3), with options: what else goes to it (options.acts false = nothing is worked in the picture)
//     own(cx)      → Promise or object: the methods of a handle that draws by itself on cx.F.stage; frame(state, seconds, live) is called as the door says; report(x, box, view, cx) draws the report picture
//     over(base, cx) → methods that replace those of the handle, caps}
//   cx: {o, F, val: the switches, api: tools of the model (look only), view(): the rig view of the last frame, h: the handle}
function mount(el, o, def) {
  var cx = { o: o, def: def, api: null, h: null }, F, base = null, last = null, car = null;
  cx.view = function () { return last; }; cx.record = null;
  // what has to end with the view, also with one that was given up while it was still being built
  var ends = []; cx.atEnd = function (f) { if (ends) ends.push(f); else f(); }; cx.onWell = function (rec, fn) { cx.atEnd(rec.on(function () { if (cx.h && !cx.h.disposed) fn(); })); };
  function finish() { var l = ends; ends = null; (l || []).forEach(function (f) { try { f(); } catch (e) { try { console.warn('[' + def.name + '] end', e); } catch (x) {} } }); }
  function said() { if (def.say && last) F.say(def.say(last, cx)); }
  function seen(v, d) { last = v; if (def.seen) def.seen(v, d, cx); said(); F.refresh(); }
  F = cx.F = frame(el, { id: def.id, name: def.name, groups: def.groups, options: o.options, store: o.store, foot: def.foot ? { title: def.foot.title, cols: def.foot.cols.map(function (c) { return { w: c.w, min: c.min, name: c.name, draw: function (w, c2) { return last ? c.draw(w, c2, last, cx) : null; } }; }) } : null,
    press: function (id, via) { if (def.press) def.press(id, via, cx); }, change: function (k, v) { if (def.change) def.change(k, v, cx); if (base && cx.api) { cx.api.repaint(); cx.api.live(); cx.api.relabel(); } F.refresh(); }, size: function (s) { if (base) { base.setInsets(F.inside()); base.resize(); } if (cx.own && cx.own.size) cx.own.size(s); } }); cx.val = F.val;
  function fail(e) { finish(); if (car) car.end(); F.end(); throw e; }
  var common = { setInsets: function (i) { var q = F.inside(i); if (base) base.setInsets(q); if (cx.own && cx.own.setInsets) cx.own.setInsets(q); }, resize: function () { F.layout(); if (base) base.resize(); }, corner: F.corner, setOption: function (n, v) { return F.take(n, v) || (base ? base.setOption(n, v) : cx.own && cx.own.setOption ? cx.own.setOption(n, v) : false); }, refreshUnits: function () { if (base) base.refreshUnits(); if (cx.own && cx.own.refreshUnits) cx.own.refreshUnits(); if (def.units) def.units(cx); said(); F.refresh(); } };
  function join(b, more) { var q = {}, k; for (k in common) q[k] = common[k]; for (k in (more || {})) if (!common[k]) q[k] = more[k]; var end = q.dispose; q.dispose = function () { finish(); if (end) end(); if (car) car.end(); F.end(); }; return handle(b, q); }
  if (def.look) {
    var o2 = {}, k, lk; for (k in o) o2[k] = o[k]; o2.insets = F.inside(o.insets); if (def.options) for (k in def.options) o2[k] = def.options[k]; if (o2.acts === false) o2.onAction = null;
    lk = def.look(cx); lk.host = el; lk.name = def.name; lk.report = { title: def.name, foot: def.foot ? function () { return F.footHigh(1600); } : 0, paint: def.foot ? F.footInk : null }; var s0 = lk.seen; lk.seen = function (v, d, api) { cx.api = api; if (s0) s0(v, d, api); seen(v, d); };
    return CAD().mountWith(F.stage, o2, lk).then(function (h) { base = cx.base = h; cx.api = h.api; return (cx.h = join(h, def.over ? def.over(h, cx) : null)); }).catch(fail);
  }
  return Promise.resolve().then(function () { last = rigNow(o); return def.own(cx); }).then(function (m) {
    cx.own = m; car = DOOR.carrier(el, function () { return sheet(el.ownerDocument, o, def.name, function (x, b, v) { if (m.report) m.report(x, b, v, cx); }); }); var f0 = m.frame, was = null, more = {}, k; for (k in m) if (k !== 'size' && k !== 'report') more[k] = m[k];
    // the rig view is worked out at most every 120 ms and only when the state has changed; the view gets it with what is new in it
    var tView = -1e9, sig = '', paused = false; more.frame = function (state, s, live) { if (paused) return; var t = now(), d = null; if (t - tView >= 120) { tView = t; var n = live ? 'l' + live.at : state ? [state.t, state.flowSeq, state.alarmVersion, state.running, state.rigup && state.rigup.v].join() : 'none'; if (n !== sig || live) { sig = n; var v = G.WTS_simRig.view(state, live ? { live: live } : undefined); d = was ? G.WTS_simRig.diff(was, v) : { any: true, key: true, first: true }; if (d.any) { was = v; seen(v, d); } else d = null; } } if (f0) f0(last, s, d, state, live); };
    more.setPaused = function (yes) { paused = !!yes; if (!yes) { tView = -1e9; sig = ''; } if (m.setPaused) m.setPaused(paused); }; more.snapshot = function () { return car ? car.snapshot() : null; };
    cx.h = join(null, more); seen(last, { any: true, key: true, first: true }); if (m.size) m.size(F.stageSize()); return cx.h;
  }).catch(fail);
}
function now() { return G.performance && typeof G.performance.now === 'function' ? G.performance.now() : Date.now(); }

var CSS = '.wsv .svk-row{position:absolute;left:0;right:0;top:0;display:flex;align-items:center;gap:10px;padding:0 10px;background:' + GROUND + ';border-bottom:1px solid #b9c0c5;overflow-x:auto;scrollbar-width:none}.wsv .svk-row::-webkit-scrollbar{display:none}.wsv .svk-g{flex:none}.wsv .svk-seg{display:flex;border:1px solid #8c959c;background:#fff}' +
  '.wsv .svk-seg button,.wsv .svk-one{appearance:none;-webkit-appearance:none;margin:0;border:0;border-radius:0;height:26px;min-height:0;padding:0 11px;background:#fff;color:' + INK + ';font-size:12.5px;font-weight:500;line-height:1;font-family:inherit;cursor:pointer;white-space:nowrap}.wsv .svk-seg button+button{border-left:1px solid #c5cbd0}.wsv .svk-seg button.on{background:' + DARK + ';color:#fff}.wsv .svk-one{border:1px solid #8c959c;height:28px}.wsv .svk-seg button[aria-disabled=true]{color:#6d767d;background:#eef0f1;cursor:default}' +
  '@media (hover:hover){.wsv .svk-seg button:not(.on):not([aria-disabled=true]):hover,.wsv .svk-one:hover{background:#e8f0f8}}.wsv .svk-seg button:focus-visible{outline-offset:-3px}.wsv .svk-say{margin-left:auto;flex:none;font-size:13px;font-weight:600;color:' + INK + ';white-space:nowrap}' +
  '.wsv .svk-stage{position:absolute;overflow:hidden}.wsv .svk-foot{position:absolute;right:0;bottom:0;background:' + GROUND + ';border-top:1px solid #b9c0c5;z-index:2}.wsv.svk[data-foot=side] .svk-foot{border-left:1px solid #b9c0c5}.wsv.svk[data-foot=sheet] .svk-foot{box-shadow:0 -4px 14px rgba(20,25,29,.14)}.wsv .svk-fh{appearance:none;-webkit-appearance:none;display:block;width:100%;margin:0;padding:0 16px;border:0;border-radius:0;min-height:0;background:none;color:' + INK + ';font-size:12.5px;font-weight:600;line-height:1;font-family:inherit;text-align:left;cursor:pointer}@media (hover:hover){.wsv .svk-fh:hover{color:#1b5fa6}}' +
  '.wsv .svk-fb{position:relative;overflow:auto;-webkit-overflow-scrolling:touch}.wsv .svk-fb>svg{position:absolute;overflow:visible}.wsv .svk-fb text{font-family:inherit}.wsv .svk-fb [role=button]{cursor:pointer}.wsv .svk-fb [role=button]:hover>rect{fill:#e8f0f8}.wsv .svk-fb:focus-visible{outline-offset:-3px}' +
  '.wsv .svk-box{position:absolute;inset:8px;margin:auto;max-width:620px;z-index:5;display:flex;flex-direction:column;background:#fff;border:1px solid #6d767d;box-shadow:0 10px 30px rgba(20,25,29,.3);-webkit-user-select:text;user-select:text}.wsv .svk-box.is-wide{max-width:980px}.wsv .svk-bh{flex:none;display:flex;align-items:center;justify-content:space-between;gap:10px;padding:0 4px 0 14px;height:40px;border-bottom:1px solid #c9ced2;font-size:14px}.wsv .svk-x{appearance:none;-webkit-appearance:none;width:40px;height:38px;min-height:0;margin:0;padding:0;border:0;background:none;color:' + INK + ';font-size:22px;cursor:pointer}' +
  '.wsv .svk-bb{flex:1 1 0;min-height:0;overflow:auto;padding:12px 14px;-webkit-overflow-scrolling:touch;font-size:13px}.wsv .svk-bb table{width:100%;border-collapse:collapse}.wsv .svk-bb :is(th,td){padding:4px 6px;border-bottom:1px solid #e1e5e8;text-align:left;font-size:13px;color:' + INK + ';background:none;text-transform:none;letter-spacing:0}.wsv .svk-bb th{font-weight:600;color:' + SOFT + '}.wsv .svk-bb :is(input,select,textarea){box-sizing:border-box;width:100%;height:30px;margin:0;padding:0 7px;border:1px solid #8c959c;border-radius:0;background:#fff;color:' + INK + ';font-size:13px;font-weight:400;line-height:1.2;font-family:inherit}.wsv .svk-bb input[type=checkbox]{width:18px;height:18px;padding:0}.wsv .svk-bb textarea{height:auto;padding:6px 7px}.wsv .svk-bb .svk-b{appearance:none;-webkit-appearance:none;width:auto;height:32px;min-height:0;margin:0 8px 0 0;padding:0 14px;border:1px solid #8c959c;border-radius:0;background:#fff;color:' + INK + ';font-size:13px;font-weight:600;line-height:1;font-family:inherit;cursor:pointer}.wsv .svk-bb .svk-b.is-main{background:' + DARK + ';border-color:' + DARK + ';color:#fff}' +
  '@media (pointer:coarse){.wsv .svk-seg button{height:40px;padding:0 12px}.wsv .svk-one{height:42px}.wsv .svk-bb :is(input,select){height:42px;font-size:16px}.wsv .svk-bb input[type=checkbox]{width:26px;height:26px}.wsv .svk-bb .svk-b{height:42px}.wsv .svk-bh{height:46px}.wsv .svk-x{width:44px;height:44px}}';

DOOR.kit = { version: '1.0.0', css: CSS, KEY: KEY, MOST: MOST, COL: { ink: INK, soft: SOFT, rule: RULE, dark: DARK, ground: GROUND }, mount: mount, frame: frame, handle: handle, sheet: sheet, stamp: stamp, rigNow: rigNow, T: T, past: past, thin: thin, span: span, record: record, values: values, picker: picker, choices: choices, pop: pop, opener: opener, icon: icon, esc: esc, words: words, measurer: measurer, coarse: coarse, cad: CAD };
})();

// === SELF-TEST ===
(function () {
  var K = ((typeof window !== 'undefined') ? window : globalThis).WTS_simView.kit, bad = [];
  function ok(c, t) { if (!c) bad.push(t); }
  var g = [{ key: 'cut', label: 'Vessels', values: [['shut', 'Closed'], ['open', 'Cut open']], def: 'open' }, { key: 'parts', label: 'Parts', multi: true, values: [['a', 'A'], ['b', 'B']], def: ['a'] }], v = K.values('x', g, { xCut: 'no', xParts: 'b c' });
  ok(v.cut === 'open' && !v.parts.a && v.parts.b, 'a kept value that is not in the list is the start value'); var s = K.span([{ t: 0, v: 100 }, { t: 1, v: 100 }]); ok(s.hi - s.lo >= 1.9 && s.lo < 100 && s.hi > 100, 'scale of a steady reading');
  var P = [], i; for (i = 0; i < 1000; i++) P.push({ t: i, v: i === 500 ? 99 : 1 }); var q = K.thin(P, 50); ok(q.length < 70 && q.some(function (p) { return p.v === 99; }), 'a peak is not lost'); ok(K.T.move([['p', 'M1 2L3 4h5V6', '', '', 1]], 10, 20)[0][1] === 'M11 22L13 24h5V26', 'a path is moved');
  if (bad.length) console.error('[49-calc-simview-kit] self-test FAILED: ' + bad.join('; ')); else console.log('[49-calc-simview-kit] self-test passed');
})();
