// Release 6.3, W0a (docs/UI-PLAN.md 3.6, 3.7): tabs and panes of the page kit, on a frame built from the real Flowline page.
//   UP1  open, start, first, remembered tab; closed panes stay in the page and out of the Tab order; event; destroy and another list in its place
//   UP2  the report is the same from every tab; new markup is closed by refresh(); a press on a kit tab leaves the page's own state alone
//   UP3  when(): greyed with the reason, never opened; taken-over buttons keep ids; two levels: closed when one of the two closes it
//   UP4  marks and numbers; registered lists; reveal opens tab, small tab and fold around a field
//   UP5  a fold shows its values, follows entry and unit change, is in the report while closed
//   UP6  nothing grows: ten rounds over four pages leave the lists of the kit as long as after two
'use strict';

const F = require('./_ui63-frame');
const WP = 'V63W0A';
const TABS = [{ id: 'well', label: 'Well line', title: 'Choke outlet to separator', help: 'well' }, { id: 'flare', label: 'Flare line' }, { id: 'fluid', label: 'Fluid and heat' }];
const list = (app, X, o) => app.win.WTS_panes(X.root, Object.assign({ key: 'kitflow', host: X.bar, label: 'Flowline views', tabs: TABS.map((t) => Object.assign({}, t)) }, o || {}));
const off = (X) => X.cards.map((c) => (c.classList.contains('wts-pane-off') ? 0 : 1)).join('');
const model = (app) => JSON.stringify(((m) => [m.inputs, m.results])(app.win.WTS_reportModel.page({ charts: false })));

module.exports = [
  {
    name: 'UP1 open, start, first, remembered tab, event, destroy; a closed pane is inert and hidden from readers but stays in the page',
    wp: WP,
    run(app, assert) {
      app.flush(5); const D = app.win.document, seen = [], opened = []; D.addEventListener('wts:pane-changed', (e) => seen.push([e.detail.route, e.detail.key, e.detail.id, e.detail.prev].join(' ')));
      let X = F.frame(app), P = list(app, X, { onOpen: (id, prev) => opened.push(id + '<' + prev) });
      assert.strictEqual(P.id(), 'well'); assert.strictEqual(off(X), '00100'); assert.deepStrictEqual(opened, ['well<null'], 'the first tab too, before the call returns');
      const tabs = Array.from(X.bar.firstElementChild.children).filter((b) => b.getAttribute('role') === 'tab'); assert.strictEqual(X.bar.firstElementChild.getAttribute('role'), 'tablist'); assert.strictEqual(X.bar.firstElementChild.getAttribute('aria-label'), 'Flowline views');
      assert.deepStrictEqual(tabs.map((b) => [b.id, b.getAttribute('data-wts-tab'), b.getAttribute('aria-selected'), b.getAttribute('tabindex')].join(' ')), ['wts_t_kitflow_well well true 0', 'wts_t_kitflow_flare flare false -1', 'wts_t_kitflow_fluid fluid false -1']);
      assert.ok(!tabs.some((b) => b.hasAttribute('data-tab') || b.classList.contains('tab-btn')), 'not a small tab of the page'); assert.strictEqual(tabs[0].getAttribute('data-help'), 'well');
      assert.strictEqual(X.body.getAttribute('role'), 'tabpanel'); assert.strictEqual(X.body.getAttribute('aria-labelledby'), 'wts_t_kitflow_well');
      X.cards.forEach((c, i) => { const shut = i !== 2; assert.strictEqual(c.hasAttribute('inert'), shut); assert.strictEqual(c.getAttribute('aria-hidden'), shut ? 'true' : null); assert.ok(c.isConnected && c.style.display !== 'none'); });
      app.click(tabs[1]); assert.strictEqual(P.id(), 'flare'); assert.strictEqual(off(X), '00011'); assert.strictEqual(seen[seen.length - 1], 'flowline kitflow flare well'); assert.strictEqual(app.storage.getItem('wtspref_tab_kitflow'), 'flare');
      assert.strictEqual(P.open('nothing'), true, 'an unknown tab opens the first one'); assert.strictEqual(P.id(), 'well'); P.open('flare');
      P.destroy(); assert.strictEqual(off(X), '11111', 'everything open again'); assert.ok(!X.bar.querySelector('[role=tab]')); assert.ok(!X.cards.some((c) => c.hasAttribute('inert') || c.hasAttribute('aria-hidden')));
      P = list(app, X); assert.strictEqual(P.id(), 'flare', 'the remembered tab'); P.destroy(); P = list(app, X, { first: 'fluid' }); assert.strictEqual(P.id(), 'fluid', 'a jump from another place'); P.destroy();
      app.storage.removeItem('wtspref_tab_kitflow'); P = list(app, X, { start: 'fluid', remember: false }); assert.strictEqual(P.id(), 'fluid'); P.open('well'); assert.strictEqual(app.storage.getItem('wtspref_tab_kitflow'), null);
    },
  },
  {
    name: 'UP2 the report is the same from every tab; a result box written again is closed by refresh; kit tabs are no work on the page',
    wp: WP,
    run(app, assert) {
      app.flush(5); const X = F.frame(app), before = model(app), P = list(app, X);
      ['well', 'flare', 'fluid'].forEach((id) => { P.open(id); assert.strictEqual(model(app), before, 'report from tab ' + id); });
      const n = F.mk(app, 'div', 'rbox', '<div class="rbox-title">New</div>'); n.setAttribute('data-wts-pane', 'well flare'); X.res.appendChild(n); P.open('fluid'); assert.ok(n.classList.contains('wts-pane-off')); P.open('flare'); assert.ok(!n.classList.contains('wts-pane-off'), 'in two tabs');
      const m = F.mk(app, 'div', 'rbox'); m.setAttribute('data-wts-pane', 'well'); X.res.appendChild(m); P.refresh(); assert.ok(m.classList.contains('wts-pane-off'), 'refresh closes new markup');
      assert.strictEqual(X.bar.firstElementChild.hasAttribute('data-rp-nosnap'), true); const page = F.saved(app, 'flowline'); assert.ok(!Object.keys(page).some((k) => /^wts_t_/.test(k)));
      const own = JSON.stringify(JSON.parse(app.storage.getItem('wts_page_flowline')).x || null); app.click(app.$('wts_t_kitflow_well')); app.win.WTS_pageAutosave.flush(); assert.strictEqual(JSON.stringify(JSON.parse(app.storage.getItem('wts_page_flowline')).x || null), own, 'the small tabs of the page are not touched');
    },
  },
  {
    name: 'UP3 a tab that does not apply is greyed with its reason; buttons that are there already keep their ids; two levels',
    wp: WP,
    run(app, assert) {
      app.flush(5); const X = F.frame(app); let has = false; const tabs = TABS.map((t) => Object.assign({}, t, t.id === 'flare' ? { when: () => has, why: 'Switch the flare line on first' } : {}));
      const P = list(app, X, { tabs }), b = app.$('wts_t_kitflow_flare'); assert.strictEqual(b.getAttribute('aria-disabled'), 'true'); assert.strictEqual(b.title, 'Switch the flare line on first');
      app.click(b); assert.strictEqual(P.id(), 'well'); const said = app.win.document.querySelector('.wts-msg'); assert.ok(said && /Switch the flare line on first/.test(said.textContent), 'the reason as a message that goes by itself (6.5; it was the reminder line, which stayed)'); assert.ok(!app.$('pgNote') || app.$('pgNote').textContent === '');
      has = true; P.refresh(); app.click(b); assert.strictEqual(P.id(), 'flare');
      // second level: the buttons stand in the page already
      const row = F.mk(app, 'div', 'wts-row2', '<div><button type="button" id="fl_own_a">A</button><button type="button" id="fl_own_b">B</button></div>'); X.cards[3].insertBefore(row, X.cards[3].firstChild);
      X.cards[3].setAttribute('data-wts-sub', 'a'); X.cards[4].setAttribute('data-wts-sub', 'b');
      const Q = app.win.WTS_panes(X.body, { key: 'kitsub', attr: 'data-wts-sub', sub: true, tabs: [{ id: 'a', el: app.$('fl_own_a') }, { id: 'b', el: app.$('fl_own_b') }] });
      assert.strictEqual(off(X), '00010'); app.click(app.$('fl_own_b')); assert.strictEqual(Q.id(), 'b'); assert.strictEqual(off(X), '00001'); P.open('well'); assert.strictEqual(off(X), '00100'); P.open('flare'); assert.strictEqual(off(X), '00001', 'the small tab is where it was');
      assert.strictEqual(app.$('fl_own_b').getAttribute('role'), 'tab');
    },
  },
  {
    name: 'UP4 marks with words, a number for things to look at, registered lists, reveal opens tab, small tab and fold outermost first',
    wp: WP,
    run(app, assert) {
      app.flush(5); const W = app.win, X = F.frame(app), P = list(app, X), b = app.$('wts_t_kitflow_flare');
      P.mark('flare', 'warn', 'tip velocity'); assert.strictEqual(b.textContent, '⚠Flare line, tip velocity'); P.mark('flare', 'ok'); assert.strictEqual(b.textContent, '✓Flare line, done'); assert.strictEqual(P.marked('flare').st, 'ok'); P.mark('flare', null); assert.strictEqual(b.textContent, 'Flare line'); P.badge('flare', 3); assert.strictEqual(b.textContent, 'Flare line3'); P.badge('flare', 0); assert.strictEqual(b.textContent, 'Flare line');
      // a list with its own switch and a fold inside a closed tab
      let own = 'x'; const inner = X.cards[4], id = Array.from(inner.querySelectorAll('input')).filter((e) => e.id)[0].id, fold = F.mk(app, 'section', 'wts-fold', '<button type="button" class="wts-fold-b"><span class="wts-fold-t">Rest</span><span class="wts-fold-v"></span></button><div class="wts-fold-p"></div>');
      while (inner.firstChild) fold.lastElementChild.appendChild(inner.firstChild); inner.appendChild(fold); const K = W.WTS_ui.fold(fold, { key: 'kit_f' }); assert.strictEqual(K.isOpen(), false);
      inner.setAttribute('data-own', 'y'); W.WTS_panes.register({ key: 'ownlist', root: X.body, attr: 'data-own', id: () => own, idOf: (e) => [e.getAttribute('data-own')], open: (i) => { own = i; W.WTS_panes.changed('ownlist', i, 'x'); } });
      W.WTS_panes.reveal(app.$(id), { focus: true, ring: true }); assert.strictEqual(P.id(), 'flare'); assert.strictEqual(own, 'y'); assert.strictEqual(K.isOpen(), true); assert.strictEqual(W.document.activeElement.id, id); assert.ok(app.$(id).classList.contains('wts-ring'));
      assert.deepStrictEqual(Array.from(W.WTS_panes.list(), (l) => l.key), ['kitflow', 'ownlist']); assert.strictEqual(P.paneOf(app.$(id)), 'flare');
      app.$('pgTitle').dispatchEvent(new W.PointerEvent('pointerdown', { bubbles: true })); assert.ok(!app.$(id).classList.contains('wts-ring'), 'the ring goes with the next press');
      assert.strictEqual(W.WTS_panes.open('kitflow', 'fluid'), true); assert.strictEqual(P.id(), 'fluid');
    },
  },
  {
    name: 'UP5 the closed line of a fold shows its values in both unit systems and with 1,5; what is inside stays in the report',
    wp: WP,
    run(app, assert) {
      app.flush(5); const W = app.win, before = (() => { F.bare(app, 'aga3'); return model(app); })(), ids = ['a_Tb', 'a_Pb'], card = app.$('a_Tb').closest('.card');
      const p = F.mk(app, 'div', 'wts-fold-p'); Array.from(card.children).filter((c) => !c.classList.contains('card-title')).forEach((c) => p.appendChild(c)); card.classList.add('wts-fold'); card.querySelector('.card-title').classList.add('wts-vh');
      card.appendChild(F.mk(app, 'button', 'wts-fold-b', '<span class="wts-fold-t">Base</span><span class="wts-fold-v"></span>')); card.appendChild(p);
      const K = W.WTS_ui.fold(card, { key: 'aga3_base', ids }), line = () => card.querySelector('.wts-fold-v').textContent; assert.match(line(), /^60 °F · 14\.696 psia$/, line()); assert.strictEqual(model(app), before, 'closed, and in the report');
      F.type(app, app.$('a_Pb'), '14.73'); assert.strictEqual(K.isOpen(), true, 'a system without `inert` (this harness): the focus in a closed fold opens it'); app.$('a_Pb').dispatchEvent(new W.Event('change', { bubbles: true })); assert.match(line(), /14\.73 psia/);
      W.WTS_a11y.decimalComma(true); K.sum(); assert.match(line(), /14,73 psia/); W.WTS_a11y.decimalComma(false);
      app.click(card.querySelector('.wts-fold-b')); assert.strictEqual(app.storage.getItem('wtspref_fold_aga3_base'), '0'); assert.ok(p.classList.contains('wts-pane-off')); app.click(card.querySelector('.wts-fold-b')); assert.strictEqual(app.storage.getItem('wtspref_fold_aga3_base'), '1');
    },
  },
  {
    name: 'UP6 the kit forgets what is no longer on the page: ten rounds over four pages leave its lists as long as after two; works without inert, observers and widths',
    wp: WP,
    run(app, assert) {
      app.flush(5); const W = app.win, n = [];
      for (let i = 0; i < 10; i++) {
        const X = F.frame(app, { strip: [['fl_pwh', 'WHP', 25], ['fl_qg', 'Gas', 0.5]] }); list(app, X); W.WTS_ui.strip(X.strip, { keys: ['fl_pwh'] });
        const m = F.mk(app, 'span', 'wts-m', '<button type="button" class="wts-b">More ▾</button><div class="wts-p"></div>'); X.bar.appendChild(m); W.WTS_ui.menu(m.firstChild, m.lastChild, { rows: () => [{ label: 'One' }] });
        ['aga3', 'choke', 'units'].forEach((r) => F.go(app, r)); n.push(JSON.stringify(W.WTS_ui.count()));
      }
      assert.strictEqual(n[9], n[1], n.join(' ')); assert.strictEqual(JSON.parse(n[9]).lists, 0); assert.strictEqual(JSON.parse(n[9]).strips, 0);
      assert.strictEqual(app.find('.main').getAttribute('data-w'), 'xl', 'nothing measured: the page counts as wide'); assert.strictEqual(app.find('.main').getAttribute('data-h'), 'ok');
    },
  },
];
