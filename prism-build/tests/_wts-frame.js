// Helpers for the simulator page as it is built since 6.4 (docs/UI-PLAN.md 4.1): the bar's menus are menus of the kit (.wts-p beside its button, rows .wts-row
// with data-act / data-v), 3D | 2D and the speeds are switches of the kit, events stand on the line over the picture, refusals in a small box on it.
'use strict';
const text = (el) => String(el ? el.textContent : '').trim();
const ACT = { start: 'resetmenu', rig: 'rigmenu', upsets: 'scen', view: 'viewmenu' };
const btn = (app, k) => app.el('wtsl_tb').querySelector('[data-act="' + ACT[k] + '"]');
const panel = (app, k) => btn(app, k).parentNode.querySelector('.wts-p');
const isOpen = (app, k) => btn(app, k).getAttribute('aria-expanded') === 'true';
function open(app, k) { if (!isOpen(app, k)) { app.click(btn(app, k)); app.flush(20); } if (!isOpen(app, k)) throw new Error('menu ' + k + ' did not open'); return panel(app, k); }
function row(app, k, act, v) { return isOpen(app, k) ? panel(app, k).querySelector('[data-act="' + act + '"]' + (v == null ? '' : '[data-v="' + v + '"]')) : null; }
const off = (r) => r.getAttribute('aria-disabled') === 'true';
const said = (app) => text(app.el('wtsl_msg'));                                              // the last event, on the line over the picture
const refused = (app) => { const t = app.el('wtsl_toast'); return text(t.lastElementChild); };
function seg(app, label, v) { return Array.from(app.el('wtsl_tb').querySelectorAll('[role="radiogroup"]')).filter((s) => s.getAttribute('aria-label') === label)[0].querySelector('[data-v="' + v + '"]'); }
const pic = (app, v) => app.click(seg(app, 'Picture', v));
const speed = (app, v) => app.click(seg(app, 'Speed', v));
const h = (app, k) => app.el('wts_live').querySelector('[data-h="' + k + '"]');              // a live reading: strip or status line
const enter = (app, el, v) => { el.focus(); el.value = String(v); app.fire(el, 'input'); app.key(el, 'Enter'); };   // a value of the strip counts with Enter
module.exports = { text, btn, panel, isOpen, open, row, off, said, refused, seg, pic, speed, h, enter };
