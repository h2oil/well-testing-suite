// Release 6.5: typing over a value (29-ui-kit.js). Until 6.4 the press after an entry with a unit or after a refused one set the caret only, so the next digits were added to the
// number that stood there: viscosity "2 mPa.s", then 1 = 21 cp; WHP 5000 refused, then 5 = 1205 psig.
//   UE1  the first press after a finished entry, one with a unit, a refused one, a value from the page and a focus set by the page marks the number; the next press sets the caret; typing keeps the caret
//   UE2  a value that is refused by the press that leaves the page is said on the new page, an older refusal is not repeated
//   UE4  the note under a refused field takes no press: the field that lies under it gets the first one
//   UE5  a message with Undo stays for a minute; after that the next press elsewhere takes it away, never by itself
//   UE3  the autosave keeps the value that is set while a row waits for Enter (data-entry), and only there
//   UE6  an entry that is still open when the window is closed or loaded again counts, as when the page is left
'use strict';
const WP = 'WPV65UE', F = require('./_ui63-frame.js'), CELLS = [['fl_pwh', 'Wellhead pressure', 'WHP', 'number', '', 'pressureG', 120], ['fl_qg', 'Gas rate', 'Qg', 'number', '', 'gasRate', 5]];
const point = (app, el, x) => { const e = new app.win.Event('pointerdown', { bubbles: true }); e.clientX = x || 0; el.dispatchEvent(e); };

module.exports = [
  { name: 'UE1 the press after a finished, converted or refused entry marks the number, the next one sets the caret', wp: WP, run(app, assert) {
    app.flush(5); const W = app.win, U = W.WTS_ui, box = F.mk(app, 'div', '', '<input type="number" id="ue_a" value="1"><input type="number" id="ue_b" value="3">'); app.$('pgBody').appendChild(box); U.markOnPress(box);
    const e = app.$('ue_a'); let marks = 0; e.select = () => marks++; const press = () => { point(app, e); if (W.document.activeElement !== e) e.focus(); app.click(e); app.flush(5); const n = marks; marks = 0; return n > 0; };
    const type = (v) => { e.value = v; e.dispatchEvent(new W.Event('input', { bubbles: true })); }, done = () => e.dispatchEvent(new W.Event('change', { bubbles: true }));
    assert.ok(press(), 'the first press'); assert.ok(!press(), 'the second one sets the caret'); type('12'); assert.ok(!press(), 'while typing'); done(); assert.ok(press(), 'after Enter'); assert.ok(!press());
    type('2'); done(); assert.ok(press(), 'after an entry with a unit: the box sends input and change'); assert.ok(!press()); type('99'); U.refuse(e, 'A goes from 0 to 10'); marks = 0; assert.ok(press(), 'after a refusal'); assert.ok(!press());
    e.blur(); e.focus(); marks = 0; assert.ok(press(), 'the page put the focus there'); assert.ok(!press()); type('4'); e.blur(); U.refuse(e, 'A goes from 0 to 10'); e.focus(); marks = 0; assert.ok(press(), 'refused after the focus had left');
    const S = F.frame(app, { strip: CELLS }), p = app.$('fl_pwh'); let m = 0; p.select = () => m++; U.strip(S.strip, { together: true, onSet: () => {} }); const go = () => { point(app, p); if (W.document.activeElement !== p) p.focus(); app.click(p); app.flush(5); const n = m; m = 0; return n > 0; };
    assert.ok(go()); assert.ok(!go()); app.input(p, '130', { change: false }); assert.ok(!go()); F.key(app, p, 'Enter'); app.flush(5); m = 0; assert.ok(go(), 'a cell of a strip after Enter');
  } },
  { name: 'UE2 refused by the press that leaves the page: said on the new page, once; an older refusal is not repeated', wp: WP, run(app, assert) {
    app.flush(5); const W = app.win, D = W.document, U = W.WTS_ui, msg = () => { const m = D.querySelector('.wts-msg>span'); return m ? m.textContent : ''; };
    const page = () => { app.hook.nav('gaslift'); app.flush(400); const e = app.el('gl_pwh'); e.focus(); return e; }, leave = (r) => { app.hook.nav(r); app.flush(400); };
    const say = (x) => x.dispatchEvent(new W.CustomEvent('change', { bubbles: true, detail: { user: true } }));      // as the browser sends it when a person leaves the field
    let e = page(); F.key(app, e, '4'); app.input(e, '4444', { change: false }); point(app, D.body); say(e); assert.notStrictEqual(e.value, '4444', 'refused by the press'); leave('gasdeliv'); assert.match(msg(), /^Not set: WHP 4444 \(goes from 0 to 3,000 psig\)$/, 'the same press');
    e = page(); F.key(app, e, '4'); app.input(e, '4444', { change: false }); leave('gasdeliv'); assert.match(msg(), /^Not set: WHP 4444 \(goes from 0 to 3,000 psig\)$/, 'left by a key or a link: the entry was still open');
    e = page(); F.key(app, e, '4'); app.input(e, '4444', { change: false }); say(e); point(app, D.body); leave('gasdeliv'); assert.strictEqual(msg(), '', 'seen on its own page before');
    e = page(); app.input(e, '150', { change: false }); leave('gasdeliv'); assert.strictEqual(msg(), '', 'a good value counts'); app.hook.nav('gaslift'); app.flush(400); assert.strictEqual(+app.el('gl_pwh').value, 150);
    e = page(); F.key(app, e, '4'); app.input(e, '4444', { change: false }); W.WTS_wells.create('Second'); app.flush(400); assert.match(msg(), /^Not set: WHP 4444/, 'a new well'); app.hook.nav('gaslift'); app.flush(400); app.input('gl_dperf', '99999', { change: false }); app.el('gl_dperf').focus(); assert.strictEqual(W.WTS_ui.settle(), null);
  } },
  { name: 'UE3 the autosave keeps the value that is set while a row waits for Enter, and only on a page that says so', wp: WP, run(app, assert) {
    app.flush(5); const U = app.win.WTS_ui, box = F.mk(app, 'div', '', '<div data-entry><input type="number" id="ue_c" value="8000"></div><input type="number" id="ue_d" value="7">'); app.$('pgBody').appendChild(box);
    const c = app.$('ue_c'), d = app.$('ue_d'); c.focus(); assert.strictEqual(U.committed(c), null); app.input(c, '99999', { change: false }); assert.strictEqual(U.committed(c).v, '8000'); assert.ok(!U.committed(c).waits); app.change(c, '99999'); assert.strictEqual(U.committed(c), null, 'finished');
    // the units change while the field has the focus: the value that is set is remembered in the unit of the screen
    app.hook.nav('gaslift'); app.flush(400); const g = app.el('gl_dperf'); g.focus(); app.win.WTS_units.setSystem('metric'); app.flush(50); const was = app.win.WTS_units.displayValue(g); app.input(g, '7', { change: false }); assert.strictEqual(U.committed(g).v, was); app.win.WTS_units.setSystem('imperial'); app.flush(50); app.hook.nav('home'); app.flush(200); app.$('pgBody').appendChild(box);
    d.focus(); app.input(d, '9', { change: false }); assert.strictEqual(U.committed(d), null, 'other pages count at once');
  } },
  { name: 'UE4 the note under a refused field is not in the way of the next press', wp: WP, run(app, assert) {
    app.flush(5); app.hook.nav('gaslift'); app.flush(400); const e = app.el('gl_pwh'); e.focus(); app.win.WTS_ui.refuse(e, 'WHP goes from 0 to 3,000 psig'); const n = app.find('.wts-ue[role=alert]'); assert.ok(n && /3,000 psig/.test(n.textContent) && !n.querySelector('button,input'));
    const css = Array.from(app.win.document.querySelectorAll('style')).map((s) => s.textContent).join('\n'); assert.ok(css.includes('.wts-ue[role=alert]{pointer-events:none}')); app.document.dispatchEvent(new app.win.Event('mousedown', { bubbles: true })); assert.ok(!app.find('.wts-ue[role=alert]'), 'it goes with the next press');
  } },
  { name: 'UE5 a message with Undo: it stays, and once its minute is over it goes with the next press beside it', wp: WP, run(app, assert) {
    app.flush(5); const W = app.win, D = W.document, at = () => app.find('.wts-msg'), end = (n) => { const e = new W.Event('animationend'); e.animationName = n; at().dispatchEvent(e); }; let undone = 0;
    W.WTS_ui.done('Example loaded', { undo: () => undone++ }); point(app, D.body); app.flush(90000); assert.ok(at(), 'a press in the first minute leaves it'); end('wts-msg-out'); assert.ok(at()); end('wts-msg-wait'); app.flush(90000); assert.ok(at(), 'never by itself');
    point(app, at().querySelector('button')); assert.ok(at(), 'a press on it'); app.click(at().querySelector('button')); assert.strictEqual(undone, 1); W.WTS_ui.done('Example loaded', { undo: () => undone++ }); end('wts-msg-wait'); point(app, D.body); assert.ok(!at()); assert.strictEqual(undone, 1);
    const css = Array.from(D.querySelectorAll('style')).map((s) => s.textContent).join('\n'); assert.ok(css.includes('.wts-msg:not(.is-short){animation:wts-msg-wait 60s}'));
  } },
  { name: 'UE6 an entry still open when the window is closed or loaded again counts, as when the page is left; a value that cannot be does not', wp: WP, run(app, assert) {
    app.flush(5); const W = app.win, rec = (r) => JSON.parse(app.storage.getItem('wts_page_' + r)).f, key = (e, v) => { e.focus(); F.key(app, e, v.slice(-1)); app.input(e, v, { change: false }); };
    app.hook.nav('gaslift'); app.flush(400); key(app.el('gl_pwh'), '175'); app.fire(W, 'pagehide'); assert.strictEqual(+rec('gaslift').gl_pwh, 175, 'a driving value');
    key(app.el('gl_dperf'), '9100'); app.fire(W, 'pagehide'); assert.strictEqual(+rec('gaslift').gl_dperf, 9100, 'a row'); app.hook.nav('home'); app.flush(400);
    app.hook.nav('aga3'); app.flush(400); key(app.el('a_Ps'), '581.5'); app.fire(W, 'pagehide'); assert.strictEqual(+rec('aga3').a_Ps, 581.5, 'a page of the frame');
    app.hook.nav('gaslift'); app.flush(400); key(app.el('gl_pwh'), '4444'); app.fire(W, 'pagehide'); assert.strictEqual(+rec('gaslift').gl_pwh, 175, 'refused as ever');
  } }
];
