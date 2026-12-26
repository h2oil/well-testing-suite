// Test pages for the page kit (29-ui-kit.js): the tests build a small frame on the real Flowline page from its own inputs, as a lane does it
// (docs/UI-PLAN.md 3.5, 3.6; docs/ui63/frame-flow.js is the full trial). The harness knows no CSS and no sizes: nothing here needs a width.
'use strict';
// 6.6: Flowline has its own frame now (WTS_pageKit); these tests are about the kit under it, so the page stands here as it draws itself
// bare = the page as it draws itself, without the frame of 6.6
const bare = (app, r) => { const P = app.win.WTS_pageKit, m = P && P.mount; if (P) P.mount = () => null; try { app.hook.nav(r); } finally { if (P) P.mount = m; } app.flush(300); };
const go = (app, r) => { if (r === 'flowline') return bare(app, r); app.hook.nav(r); app.flush(300); };
const mk = (app, t, c, h) => { const e = app.win.document.createElement(t); if (c) e.className = c; if (h != null) e.innerHTML = h; return e; };
// opens Flowline (calculated) and gives {root, bar, top, strip, body, res, cards, fg(id)}: bar and strip on top, every card in a pane, results at the right
function frame(app, o) {
  o = o || {}; go(app, 'flowline'); const root = app.$('fl_root'), res = app.$('fl_res'), cards = Array.from(root.children).filter((c) => c.classList.contains('card'));
  const fg = (id) => app.$(id).closest('.fg-item'), top = mk(app, 'div', 'wts-top'), bar = mk(app, 'div', 'wts-bar', '<span class="wts-sp"></span><button type="button" class="wts-b" id="kit_tool">Tool</button>');
  const strip = mk(app, 'div', 'card wts-strip', '<div class="card-title wts-vh">Stream &amp; Conditions</div>'), body = mk(app, 'div', 'wts-body');
  (o.strip || []).forEach(([id, short, inc]) => { const f = fg(id); f.querySelector('label').setAttribute('data-short', short); app.$(id).setAttribute('data-inc', inc); strip.appendChild(f); });
  top.appendChild(bar); if ((o.strip || []).length) top.appendChild(strip);
  const P = ['fluid', 'fluid', 'well', 'flare', 'flare']; cards.forEach((c, i) => { c.setAttribute('data-wts-pane', P[i] || 'well'); body.appendChild(c); }); body.appendChild(res);
  root.innerHTML = ''; root.appendChild(top); root.appendChild(body);
  return { root, bar, top, strip, body, res, cards, fg };
}
const key = (app, el, k, o) => { el.dispatchEvent(new app.win.KeyboardEvent('keydown', Object.assign({ key: k, bubbles: true, cancelable: true }, o || {}))); app.flush(20); };
// a person types over the whole field: 'beforeinput' starts the edit of the units layer, then the text and one 'input'
const type = (app, el, v) => { if (app.win.document.activeElement !== el) el.focus(); el.dispatchEvent(new app.win.InputEvent('beforeinput', { bubbles: true, cancelable: true, inputType: 'insertText', data: String(v).slice(-1) })); el.value = String(v); el.dispatchEvent(new app.win.InputEvent('input', { bubbles: true, inputType: 'insertText' })); app.flush(20); };
const stored = (app, el) => { let v; app.win.WTS_units.runCanonical(() => { v = el.value; }); return v; };
const saved = (app, r) => { app.win.WTS_pageAutosave.flush(); return JSON.parse(app.storage.getItem('wts_page_' + r)).f; };
module.exports = { bare, frame, go, mk, key, type, stored, saved };
