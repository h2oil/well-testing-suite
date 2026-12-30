// Release 6.4: what the page kit (29-ui-kit.js) got after the first modules were built on it (docs/UI-PLAN.md 3.4, 3.9, 3.11).
//   UX1  a strip that sets together: Enter in the entry box sets all that waits, Tab only puts the converted value into the cell; both unit systems, once with 1,5
//   UX2  a value the page refuses in the box sets nothing; Esc leaves everything as it was; a simple strip still gives one 'change' and nothing else
//   UX3  the press on a menu button reaches the page; the menu opens and closes as before
//   UX4  a panel that would leave the window at either side is moved in; one that fits stays
//   UX5  the rules of the style sheet: dark letters on an open or pressed main button, no tick on a pressed icon button, the "Set" box at the left
//   UX6  the first press into a value of a strip marks it   UX7  a jump to a field that is put away shows it
'use strict';

const F = require('./_ui63-frame');
const WP = 'V64K';
const CELLS = [['fl_pwh', 'WHP', 50], ['fl_qg', 'Gas', 0.5], ['fl_psep', 'Sep P', 5]];
const box = (app) => app.find('.wts-ue input');
const near = (assert, a, b, tol, m) => assert.ok(Math.abs(a - b) <= tol, m + ': ' + a + ' against ' + b);

module.exports = [
  {
    name: 'UX1 Enter in the entry box sets everything that waits, Tab only puts the value into the cell',
    wp: WP,
    run(app, assert) {
      app.flush(5); const W = app.win, U = W.WTS_units;
      [['imperial', false, 100, 10.5], ['metric', false, 104, 11.5], ['imperial', true, 108, 12.5]].forEach(([sys, comma, a, b], n) => {
        U.setSystem(sys); if (comma) W.WTS_a11y.decimalComma(true); const X = F.frame(app, { strip: CELLS }), sent = [], S = W.WTS_ui.strip(X.strip, { together: true, onSet: (l) => sent.push(l) }), say = sys + (comma ? ', 1,5' : '');
        // Tab: the cell waits with the converted value, nothing is set
        assert.ok(U.openEntry(app.$('fl_pwh'), a + ' bar')); F.key(app, box(app), 'Tab'); app.flush(30);
        assert.deepStrictEqual(Array.from(S.waiting()), ['fl_pwh'], say); assert.strictEqual(sent.length, 0, say); assert.ok(!box(app), 'the box is gone');
        near(assert, parseFloat(F.stored(app, app.$('fl_pwh'))), a * 14.503774, 0.002, say);
        // Enter: one press, both values
        assert.ok(U.openEntry(app.$('fl_psep'), String(b).replace('.', comma ? ',' : '.') + ' bar')); F.key(app, box(app), 'Enter'); app.flush(30);
        assert.strictEqual(sent.length, 1, say + ': one press'); assert.deepStrictEqual(Array.from(sent[0], (x) => x.key), ['fl_pwh', 'fl_psep'], say); assert.deepStrictEqual(Array.from(S.waiting()), []);
        near(assert, parseFloat(F.stored(app, app.$('fl_psep'))), b * 14.503774, 0.01, say); assert.ok(app.$('fl_psep').closest('.fg-item').classList.contains('is-set'));
        // the button Set of the box says the same as Enter
        U.openEntry(app.$('fl_qg'), (12 + n) + ' MMscfd'); app.click(Array.from(app.findAll('.wts-ue button')).filter((b) => b.textContent === 'Set')[0]); app.flush(30); assert.strictEqual(sent.length, 2, say); assert.strictEqual(sent[1][0].key, 'fl_qg');
        if (comma) W.WTS_a11y.decimalComma(false);
      });
    },
  },
  {
    name: 'UX2 refused or left with Esc: nothing is set; a simple strip gets its one change',
    wp: WP,
    run(app, assert) {
      app.flush(5); const W = app.win, U = W.WTS_units, X = F.frame(app, { strip: CELLS }), sent = [], el = app.$('fl_pwh'), was = F.stored(app, el);
      const S = W.WTS_ui.strip(X.strip, { together: true, onSet: (l) => sent.push(l), derive: (k, s) => { if (k === 'fl_pwh' && s.num(k) > 10000) W.WTS_ui.refuse(el, 'At most 10,000 psig'); } });
      U.openEntry(el, '900 bar'); F.key(app, box(app), 'Enter'); app.flush(30); assert.strictEqual(sent.length, 0, 'refused'); assert.strictEqual(F.stored(app, el), was, 'the old value is back'); assert.match(app.find('.wts-ue[role=alert]').textContent, /At most 10,000/);
      app.$('kit_tool').dispatchEvent(new W.MouseEvent('mousedown', { bubbles: true }));
      U.openEntry(app.$('fl_psep'), '12 bar'); F.key(app, box(app), 'Enter'); app.flush(30); assert.strictEqual(sent.length, 1, 'the next good value counts again');
      U.openEntry(el, '100 bar'); F.key(app, box(app), 'Escape'); app.flush(30); assert.strictEqual(sent.length, 1); assert.strictEqual(F.stored(app, el), was); assert.deepStrictEqual(Array.from(S.waiting()), []);
      F.go(app, 'aga3'); const Y = F.frame(app, { strip: CELLS }), seen = []; W.WTS_ui.strip(Y.strip, {}); app.$('fl_pwh').addEventListener('change', () => seen.push(1)); U.openEntry(app.$('fl_pwh'), '100 bar'); F.key(app, box(app), 'Enter'); app.flush(30); assert.strictEqual(seen.length, 1, 'simple strip');
    },
  },
  {
    name: 'UX3 the press on a menu button goes on to the page, and the menu works as before',
    wp: WP,
    run(app, assert) {
      app.flush(5); const X = F.frame(app, { strip: [] }), w = F.mk(app, 'span', 'wts-m', '<button type="button" class="wts-b">Rig ▾</button><div class="wts-p"></div>'); X.bar.insertBefore(w, X.bar.firstChild);
      const M = app.win.WTS_ui.menu(w.firstChild, w.lastChild, { rows: () => [{ label: 'One', run: () => {} }] }); let ends = 0; X.root.addEventListener('click', () => ends++);
      app.click(w.firstChild); assert.strictEqual(ends, 1, 'a page that waits for the end of a press hears it'); assert.ok(M.isOpen()); app.click(w.firstChild); assert.strictEqual(ends, 2); assert.ok(!M.isOpen());
      app.click(w.firstChild); app.click(w.lastChild.querySelector('.wts-row')); assert.ok(!M.isOpen());
    },
  },
  {
    name: 'UX4 a panel stays inside the window at both sides',
    wp: WP,
    run(app, assert) {
      app.flush(5); const D = app.win.document, X = F.frame(app, { strip: [] }), made = (cls, left, width) => {
        const w = F.mk(app, 'span', 'wts-m', '<button type="button" class="wts-b">x</button><div class="wts-p' + cls + '"></div>'); X.bar.insertBefore(w, X.bar.firstChild); const p = w.lastChild; p.style.position = 'absolute'; p.style.left = cls ? '0px' : 'auto';
        p.getBoundingClientRect = () => ({ left, right: left + width, top: 0, bottom: 10, width, height: 10 }); app.win.WTS_ui.menu(w.firstChild, p, { rows: () => [{ label: 'One' }] }); app.click(w.firstChild); const r = [p.style.marginLeft || '', p.style.marginRight || '']; app.click(w.firstChild); return r;
      };
      Object.defineProperty(D.documentElement, 'clientWidth', { value: 390, configurable: true });
      assert.deepStrictEqual(made(' wts-p--l', 200, 236), ['-54px', ''], 'opens to the right: 436 of 390 px, 8 px stay free'); assert.deepStrictEqual(made('', -40, 236), ['', '-48px'], 'opens to the left'); assert.deepStrictEqual(made(' wts-p--l', 20, 236), ['', ''], 'fits');
    },
  },
  {
    name: 'UX5 colours of the main button, icon button without a tick, place of the Set box',
    wp: WP,
    run(app, assert) {
      const css = Array.from(app.win.document.querySelectorAll('style')).map((s) => s.textContent).join('\n'), at = (t) => { const i = css.indexOf(t); assert.ok(i > 0, t); return i; };
      assert.ok(at('.wts-b--main:is([aria-expanded=true],[aria-pressed=true],[aria-checked=true]){background:var(--accent2);border-color:var(--accent2);color:var(--on-accent)}') > at('.wts-b[aria-expanded=true]{border-color:var(--accent);color:var(--accent)}'), 'after the rule it corrects');
      at('.wts-b--ic:is([aria-pressed=true],[aria-checked=true])::after{content:none}'); at('.wts-setbox>div{position:absolute;left:var(--wts-set-x,0)');
    },
  },
  {
    name: 'UX6 the first press into a value of a strip marks it, the second one sets the caret; a jump to the field that is put away in a cell opens the cell',
    wp: WP,
    run(app, assert) {
      app.flush(5); const W = app.win, X = F.frame(app, { strip: CELLS }), e = app.$('fl_pwh'); let marks = 0; e.select = () => marks++;
      W.WTS_ui.strip(X.strip, { together: true, onSet: () => {} });
      const press = () => { e.dispatchEvent(new W.Event('pointerdown', { bubbles: true })); e.focus(); app.click(e); };
      press(); assert.strictEqual(marks, 1); press(); assert.strictEqual(marks, 1, 'it has the focus already'); app.$('fl_qg').focus(); press(); assert.strictEqual(marks, 2);
    },
  },
  {
    name: 'UX7 reveal opens the strip cell of a second field and tells the page which field is wanted',
    wp: WP,
    run(app, assert) {
      app.flush(5); app.hook.nav('wts'); app.flush(700); const cell = app.el('wts_beanFix').closest('.wts-cell'), P = app.win.WTS_panes, asked = []; app.document.addEventListener('wts:reveal', (e) => asked.push(e.target.id));
      assert.ok(!cell.classList.contains('is-open')); P.reveal(app.el('wts_beanFix'), { focus: true }); assert.ok(cell.classList.contains('is-open')); assert.strictEqual(app.document.activeElement.id, 'wts_beanFix');
      const dest = app.el('wts_sepByDest'), off = () => dest.closest('.fg-item').classList.contains('wts-pane-off'); assert.ok(off(), 'V-101 is in: put away'); P.reveal(dest, { focus: true }); assert.ok(!off(), 'asked for: on show'); assert.strictEqual(app.el('wts_live').__frame.panes.id(), 'setup');
      assert.deepStrictEqual(asked, ['wts_beanFix', 'wts_sepByDest']);
    },
  },
  {
    name: 'UX7b reveal slides the box a field stands in, not only the page, and looks once more when the heights of the tab that was opened stand (6.7: "Zero skin" from the search box)',
    wp: WP,
    run(app, assert) {
      app.flush(5); app.hook.nav('wellperf'); app.flush(700); const W = app.win, D = app.document, body = app.el('pgBody'), P = W.WTS_panes;
      // a page of 500 px that does not slide; in it a list of 500 px that does, with a field at 1,200 px, later (the plot over it takes its height) at 1,300 px
      const list = D.createElement('div'), field = D.createElement('input'); let at = 1200; list.appendChild(field); body.appendChild(list); const own = W.getComputedStyle;
      W.getComputedStyle = function (e) { return e === list ? { overflowY: 'auto', getPropertyValue: () => '' } : own.apply(W, arguments); };
      const box = (top, h) => ({ top, bottom: top + h, left: 0, right: 100, x: 0, y: top, width: 100, height: h }), px = (e, k, v) => Object.defineProperty(e, k, { configurable: true, get: () => v });
      body.getBoundingClientRect = () => box(0, 500); list.getBoundingClientRect = () => box(0, 500); field.getBoundingClientRect = () => box(at - list.scrollTop, 20); field.getClientRects = () => [box(0, 20)]; ['.wts-top', '.wts-bar'].forEach((q) => { const e = body.querySelector(q); if (e) px(e, 'offsetHeight', 0); }); px(list, 'scrollHeight', 1600); px(list, 'clientHeight', 500);
      const seen = () => { const r = field.getBoundingClientRect(); return r.top >= 0 && r.bottom <= 500; }, page = body.scrollTop;
      P.reveal(field, { focus: true }); assert.ok(seen(), 'in sight at once: ' + field.getBoundingClientRect().top); at += 400; assert.ok(!seen()); app.flush(100); assert.ok(seen(), 'and after the heights have changed'); assert.strictEqual(body.scrollTop, page, 'the page itself had nothing to do');
      const was = list.scrollTop; at += 400; app.flush(1000); assert.strictEqual(list.scrollTop, was, 'afterwards it leaves the page alone'); W.getComputedStyle = own;
    },
  },
];
