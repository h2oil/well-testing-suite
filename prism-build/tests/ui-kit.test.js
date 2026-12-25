// Release 6.3, W0a (docs/UI-PLAN.md 3.2 to 3.4, 3.18): the other parts of the page kit. The header and the left menu get their markup in the next
// step; here their logic runs on small stand-ins.
//   UK1  menus: one open in the whole app, rows built new, why / stay / checked, Esc and a press outside, group panels
//   UK2  switch: one Tab stop, arrows, a choice that is not possible; the text of a button
//   UK3  messages: the reminder line shows one note at a time, `keep`, `first`, elements with their own buttons; done with Undo
//   UK4  left menu: hide, open over the page, keep open, the help holds it, no choice stored
//   UK5  the mark in Save: browser, equal, changed, equal again; a page that only stores its defaults leaves it equal; New
//   UK6  header rows of a module, commands with the ids the search box knows, short title
'use strict';

const F = require('./_ui63-frame');
const WP = 'V63W0A';
const T = (l) => Array.from(l, (e) => e.textContent);
function menu(app, host, o, id) { const m = F.mk(app, 'span', 'wts-m', '<button type="button" class="wts-b" id="' + id + '">' + id + ' ▾</button><div class="wts-p"></div>'); host.appendChild(m); return app.win.WTS_ui.menu(m.firstChild, m.lastChild, o); }

module.exports = [
  {
    name: 'UK1 menus: one open at a time, rows built at each opening, greyed rows say why, Esc and a press outside close, the focus goes back',
    wp: WP,
    run(app, assert) {
      app.flush(5); F.go(app, 'units'); const D = app.win.document, U = app.win.WTS_ui, g = app.$('pgBody'), log = []; let n = 0, on = false;
      const A = menu(app, g, { rows: () => [{ head: 'Group' }, { label: 'First ' + (++n), hint: 'x', run: () => log.push('first') }, { sep: true }, { label: 'No', why: 'No result yet', run: () => log.push('no') }, { label: 'Tick', checked: on, stay: true, view: true, id: 'tick', run: () => { on = !on; } }] }, 'mA'), B = menu(app, g, { rows: () => [{ label: 'B1' }] }, 'mB');
      const a = app.$('mA'); app.click(a); assert.ok(A.isOpen()); assert.strictEqual(a.getAttribute('aria-expanded'), 'true'); assert.deepStrictEqual(T(A.panel.querySelectorAll('.wts-row')), ['First 1x', 'NoNo result yet', 'Tick']); assert.strictEqual(A.panel.querySelectorAll('[aria-disabled=true]').length, 1);
      app.click(app.$('mB')); assert.ok(!A.isOpen() && B.isOpen(), 'one open'); app.click(a); assert.match(A.panel.querySelector('.wts-row').textContent, /First 2/); app.click(A.panel.querySelectorAll('.wts-row')[1]); assert.ok(A.isOpen()); assert.deepStrictEqual(log, []);
      const t = A.panel.querySelector('[data-act=tick]'); assert.ok(t.hasAttribute('data-rp-nosnap')); app.click(t); assert.ok(A.isOpen(), 'stays'); assert.strictEqual(A.panel.querySelector('[data-act=tick]').getAttribute('aria-checked'), 'true'); assert.strictEqual(D.activeElement.getAttribute('data-act'), 'tick');
      F.key(app, D.activeElement, 'Escape'); assert.ok(!A.isOpen()); assert.strictEqual(D.activeElement.id, 'mA'); F.key(app, a, 'ArrowDown'); assert.ok(A.isOpen()); assert.match(D.activeElement.textContent, /First/); F.key(app, D.activeElement, 'End'); assert.match(D.activeElement.textContent, /Tick/); F.key(app, D.activeElement, 'ArrowDown'); assert.match(D.activeElement.textContent, /First/);
      app.click(D.activeElement); assert.deepStrictEqual(log, ['first']); assert.ok(!A.isOpen()); assert.strictEqual(D.activeElement.id, 'mA');
      app.click(a); app.$('pgTitle').dispatchEvent(new app.win.PointerEvent('pointerdown', { bubbles: true })); assert.ok(!A.isOpen()); app.click(a); U.closeMenus(); assert.ok(!A.isOpen());
      const C = menu(app, g, { group: true }, 'mC'); C.panel.innerHTML = '<select id="mCs"><option>1</option></select>'; app.click(app.$('mC')); assert.strictEqual(C.panel.getAttribute('role'), null); app.$('mCs').focus(); F.key(app, app.$('mCs'), 'Tab'); assert.ok(!C.isOpen(), 'Tab past the last field closes it');
    },
  },
  {
    name: 'UK2 switch and button text',
    wp: WP,
    run(app, assert) {
      app.flush(5); F.go(app, 'units'); const U = app.win.WTS_ui, h = F.mk(app, 'div'), got = []; app.$('pgBody').appendChild(h);
      const S = U.seg(h, { label: 'View', items: [{ id: '3d', label: '3D' }, { id: 'x', label: 'X', why: 'Not on this device' }, { id: '2d', label: '2D' }], value: '3d', onPick: (i) => got.push(i) }), b = Array.from(S.el.children);
      assert.strictEqual(S.el.getAttribute('role'), 'radiogroup'); assert.deepStrictEqual(b.map((x) => x.getAttribute('aria-checked') + x.tabIndex), ['true0', 'false-1', 'false-1']); b[0].focus(); F.key(app, b[0], 'ArrowRight'); assert.strictEqual(S.value(), '2d', 'past the one that is not possible'); app.click(b[1]); assert.strictEqual(S.value(), '2d'); S.set('3d'); assert.deepStrictEqual(got, ['2d'], 'set() is silent');
      const q = F.mk(app, 'button', 'wts-b', 'Solve'); h.appendChild(q); U.text(q, 'Solve for 700 STB/d', 'Solve'); assert.strictEqual(q.textContent, 'Solve for 700 STB/d'); assert.strictEqual(q.getAttribute('aria-label'), 'Solve for 700 STB/d'); U.text(q, 'Cancel'); assert.strictEqual(q.textContent, 'Cancel'); assert.ok(!q.hasAttribute('data-brief') && !q.hasAttribute('aria-label'));
      app.win.WTS_a11y.decimalComma(true); assert.strictEqual(U.num('12.5'), '12,5'); app.win.WTS_a11y.decimalComma(false); assert.strictEqual(U.num('12.5'), '12.5');
    },
  },
  {
    name: 'UK3 the reminder line shows one note at a time; notes without keep go with the page; a bar with its own buttons; done with Undo',
    wp: WP,
    run(app, assert) {
      app.flush(5); F.go(app, 'units'); const U = app.win.WTS_ui, line = () => app.$('pgNote').textContent, hit = [];
      U.note({ id: 'a', text: 'Survey missing', actions: [{ label: 'Open it', run: () => hit.push('a') }] }); U.note({ id: 'b', text: 'Storage is full', bad: true, keep: true }); assert.match(line(), /^Survey missingOpen it/); assert.ok(app.$('pgNote').nextElementSibling.id === 'pgBody' && app.$('pgNote').classList.contains('rp-skip')); app.click(app.find('#pgNote .wts-b')); assert.deepStrictEqual(hit, ['a']);
      const bar = F.mk(app, 'div', '', '<span>Backup is old</span><button type="button" id="kitNow">Save now</button>'); bar.id = 'kitBar'; bar.setAttribute('style', 'position:fixed'); U.note({ id: 'kitBar', el: bar, first: true, keep: true }); assert.match(line(), /^Backup is oldSave now$/); assert.ok(!bar.hasAttribute('style')); assert.ok(app.$('kitNow'));
      assert.ok(U.note.has('a')); U.note('kitBar'); assert.match(line(), /^Survey/); U.clear(); assert.ok(!U.note.has('a')); assert.match(line(), /^Storage is full/); assert.strictEqual(app.$('pgNote').getAttribute('role'), 'alert'); app.click(app.find('#pgNote .wts-b--ic')); assert.strictEqual(line(), '');
      U.done('2 values taken', { undo: () => hit.push('undo') }); const m = app.find('.wts-msg'); assert.ok(m.closest('.main') && !m.closest('#pgBody')); app.click(m.querySelector('button')); assert.deepStrictEqual(hit, ['a', 'undo']); assert.ok(!app.find('.wts-msg')); U.done('Again'); U.done('Newest'); assert.strictEqual(app.findAll('.wts-msg').length, 1); assert.strictEqual(app.$('wts_say').textContent, 'Newest'); U.clear(); assert.ok(!app.find('.wts-msg'));
    },
  },
  {
    name: 'UK4 left menu: hide and keep open are remembered, opening it over the page is not, the help panel only borrows the room',
    wp: WP,
    run(app, assert) {
      app.flush(5); const W = app.win, D = W.document, S = W.WTS_sidebar, KEY = 'wts_ui_nav_hidden'; assert.strictEqual(JSON.stringify(S.state()), '{"off":false,"pop":false,"held":false}'); S.hide(); assert.strictEqual(S.state().off, app.$('navHideBtn') !== null, 'without its two buttons the menu is never hidden');
      if (!app.$('navHideBtn')) { const h = F.mk(app, 'button', 'sb-hide-btn'), o = F.mk(app, 'button', 'wts-b nav-open-btn'); h.id = 'navHideBtn'; o.id = 'navOpenBtn'; app.$('sidebar').insertBefore(h, app.$('sidebar').firstChild); app.find('.page-header').insertBefore(o, app.find('.page-header').firstChild); S._init(); }
      S.show(); const st = () => { const s = S.state(); return [s.off ? 'off' : 'on', s.pop ? 'pop' : '', s.held ? 'held' : ''].join(''); }, hide = app.$('navHideBtn'), open = app.$('navOpenBtn'); assert.strictEqual(st(), 'on'); app.click(hide); assert.strictEqual(st(), 'off'); assert.strictEqual(app.storage.getItem(KEY), '1'); assert.strictEqual(D.activeElement, open); assert.strictEqual(hide.getAttribute('aria-label'), 'Keep the menu open');
      app.click(open); assert.strictEqual(st(), 'offpop'); assert.strictEqual(open.getAttribute('aria-expanded'), 'true'); F.key(app, D.activeElement || open, 'Escape'); assert.strictEqual(st(), 'off'); assert.strictEqual(D.activeElement, open); app.click(open); app.$('pgBody').dispatchEvent(new W.PointerEvent('pointerdown', { bubbles: true })); assert.strictEqual(st(), 'off'); app.click(open); F.go(app, 'aga3'); assert.strictEqual(st(), 'off', 'a page was picked'); assert.strictEqual(app.storage.getItem(KEY), '1');
      app.click(open); app.click(hide); assert.strictEqual(st(), 'on', 'Keep open'); assert.strictEqual(app.storage.getItem(KEY), '0'); S.hold(true); assert.strictEqual(st(), 'offheld'); assert.strictEqual(app.storage.getItem(KEY), '0'); S.hold(false); assert.strictEqual(st(), 'on');
      app.storage.removeItem(KEY); app.$('pgBody').focus(); app.resize(900, 800); assert.strictEqual(st(), 'off', 'no choice stored: hidden under 1,000 px'); app.resize(1280, 800); assert.strictEqual(st(), 'on'); app.resize(1280, 420); assert.strictEqual(st(), 'on', 'only the height changed'); app.resize(1280, 800);
    },
  },
  {
    name: 'UK5 the mark in Save compares contents: equal after a save, changed after an entry, equal again when it is taken back; opening pages changes nothing',
    wp: WP,
    run(app, assert) {
      app.flush(5); const W = app.win, D = W.document, H = W.WTS_header, form = () => { W.WTS_pageAutosave.flush(); const s = H.saveState(); return s.form + (s.changed.length ? ' ' + s.changed.join(',') : ''); }, file = (d) => D.dispatchEvent(new W.CustomEvent('wts:projectfile', { detail: d }));
      assert.strictEqual(form(), 'browser'); assert.match(H.saveState().text, /No project file yet\. Kept in this browser/); F.go(app, 'aga3'); const el = app.$('a_dP'), was = el.value; const person = (id, v) => { const e = app.$(id); e.value = v; ['input', 'change'].forEach((t) => e.dispatchEvent(new W.CustomEvent(t, { bubbles: true, detail: { user: true } }))); app.flush(400); };
      person('a_dP', '51'); W.WTS_pageAutosave.flush(); file({ name: 'jebel7.wts' }); assert.strictEqual(form(), 'equal'); assert.match(H.saveState().text, /Equal to jebel7\.wts, saved \d\d:\d\d/);
      const quiet = () => { W.WTS_ui.clear(); }; Array.from(new Set(app.findAll('.nav-btn[data-p]').map((b) => b.getAttribute('data-p')))).filter((r) => !/^(account|admin|wts|prism|dca|pta)$/.test(r)).forEach((r) => { quiet(); F.go(app, r); assert.ok(form() === 'equal', r + ' only opened: ' + form()); });
      F.go(app, 'aga3'); person('a_dP', '60'); assert.match(form(), /^changed .*wts_page_aga3/); assert.match(H.saveState().text, /Changed since jebel7\.wts of/); quiet(); F.go(app, 'choke'); assert.match(form(), /^changed/, 'an old change stays'); F.go(app, 'aga3'); person('a_dP', '51'); assert.strictEqual(form(), 'equal', 'the same contents again'); assert.ok(was);
      const again = require('./_harness').loadApp({ storage: app.storage }); again.flush(5); assert.strictEqual(again.win.WTS_header.saveState().form, 'equal', 'after a reload'); file(null); assert.strictEqual(form(), 'browser', 'New');
    },
  },
  {
    name: 'UK6 rows of a module, the commands of the header, the short title',
    wp: WP,
    run(app, assert) {
      app.flush(5); const W = app.win, H = W.WTS_header; assert.strictEqual(H.rows('aga3', 'file').length, 0); H.items('aga3', { file: () => [{ label: 'Import plate list' }], first: () => { throw new Error('x'); }, only: true }); assert.strictEqual(H.rows('aga3', 'file')[0].label, 'Import plate list'); assert.strictEqual(H.rows('aga3', 'first').length, 0, 'a fault in a module does not stop the panel'); assert.strictEqual(H.only('aga3'), true); assert.strictEqual(H.only('choke'), false);
      const ids = Array.from(H.table(), (c) => c.id); assert.strictEqual(new Set(ids).size, ids.length); W.WTS_shell.ACTIONS.forEach((a) => assert.ok(ids.indexOf(a) >= 0, 'the search box keeps ' + a)); const run = (i) => H.table().filter((c) => c.id === i)[0].run();
      run('metric'); assert.strictEqual(W.WTS_units.getSystem(), 'metric'); run('units'); assert.strictEqual(W.WTS_units.getSystem(), 'imperial'); run('compareWells'); app.flush(50); assert.strictEqual(app.$('pgTitle').textContent, 'Well Comparison'); run('renameWell'); assert.strictEqual(app.$('wts_well_menu').hidden, false);
      F.go(app, 'aga3'); H.page('aga3'); const t = app.$('pgTitle'); assert.ok(t.title.indexOf(t.textContent) === 0 && t.title.indexOf(' — ') > 0); assert.ok(!t.getAttribute('data-short') || t.getAttribute('data-short').length < t.textContent.length); F.go(app, 'choke'); H.page('choke'); assert.ok(app.find('.main').classList.contains('has-hub')); F.go(app, 'aga3'); H.page('aga3'); assert.ok(!app.find('.main').classList.contains('has-hub'));
    },
  },
];
