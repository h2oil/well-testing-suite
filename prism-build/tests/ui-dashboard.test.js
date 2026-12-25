// Release 6.3, W0b (docs/UI-PLAN.md 3.14, 3.2): dashboard, search box, the line about the new header.
//   UD1  one box per menu group, one row per page with the description as tooltip; no Help row; long names give way to the name in the menu
//   UD2  the phone: groups closed, one press opens one, a search opens all; elsewhere the headings are no buttons
//   UD3  the job line: what needs a look stands apart, more than four pages behind one press, the last report
//   UD4  the search box lists the fields of the open page by label and heading, opens the one that is picked, and has every command of the header
//   UD5  the line about the new header comes once per device; "Show me" opens the help
'use strict';

const WP = 'V63W0B', F = require('./_ui63-frame');
const T = (l) => Array.from(l, (e) => e.textContent.trim());

module.exports = [
  {
    name: 'UD1 dashboard rows: a box per menu group in the order of the menu, symbol, name and star per page, the description as tooltip',
    wp: WP,
    run(app, assert) {
      app.flush(5); F.go(app, 'home'); const L = app.find('.dash-list'); assert.ok(L); const S = Array.from(L.querySelectorAll('.dash-sec[data-group]')); assert.ok(S.length >= 8); assert.strictEqual(S[0].getAttribute('data-group'), 'Metering & Chokes');
      assert.ok(!L.querySelector('[data-id="help"]') && !app.find('.dash-sec[data-group="Overview"]')); const c = L.querySelector('[data-id="wellperf"]'); assert.strictEqual(c.querySelector('h3').textContent, 'Nodal Analysis', 'the name of the menu row');
      assert.match(c.getAttribute('aria-label'), /Well Performance/); assert.ok(c.title.length > c.getAttribute('aria-label').length + 10, 'the tooltip tells what it does'); app.input('dash_search', 'well performance'); assert.ok(!c.classList.contains('hidden'), 'the long name is found'); app.input('dash_search', 'gilbert'); assert.ok(!L.querySelector('[data-id="choke"]').classList.contains('hidden'), 'and the description');
      assert.ok(!app.find('#wtsJobDash [data-v5act="palette"]') && !app.find('#wtsJobDash [data-v5act="settings"]'), 'search and settings stand in the header');
    },
  },
  {
    name: 'UD2 on the phone the groups are closed, one press opens one and a search opens all; elsewhere a heading is no Tab stop',
    wp: WP,
    run(app, assert) {
      app.flush(5); const m = app.find('.main'); F.go(app, 'home'); const b = () => app.find('.dash-sec[data-group="Live Data"] .dash-group-b'), sec = () => app.find('.dash-sec[data-group="Live Data"]');
      assert.strictEqual(b().getAttribute('tabindex'), '-1'); assert.ok(!b().hasAttribute('aria-expanded')); app.click(b()); assert.ok(!sec().classList.contains('is-open'));
      m.style.width = '390px'; app.win.WTS_ui.layout(); F.go(app, 'home'); assert.strictEqual(m.getAttribute('data-w'), 's'); assert.strictEqual(b().getAttribute('aria-expanded'), 'false'); assert.ok(!b().hasAttribute('tabindex')); app.click(b()); assert.ok(sec().classList.contains('is-open')); assert.strictEqual(b().getAttribute('aria-expanded'), 'true');
      const o = app.find('.dash-sec[data-group="Metering & Chokes"] .dash-group-b'); app.input('dash_search', 'choke'); assert.ok(app.find('.dash-list').classList.contains('is-search')); assert.strictEqual(o.getAttribute('aria-expanded'), 'true'); app.input('dash_search', ''); assert.strictEqual(o.getAttribute('aria-expanded'), 'false'); assert.ok(!app.find('.dash-list').classList.contains('is-search'));
      m.style.width = ''; app.win.WTS_ui.layout();
    },
  },
  {
    name: 'UD3 the job line names the well, sets pages with changed inputs apart, folds a long list and gives the time of the last report',
    wp: WP,
    run(app, assert) {
      app.flush(5); const W = app.win, S = W.WTS_shell; F.go(app, 'home'); assert.match(app.$('wtsJobDash').textContent, /no results yet/); assert.match(app.$('wtsJobDash').textContent, /none yet/);
      ['choke', 'chokecnv', 'orifice', 'turbmeter', 'aga3', 'sep'].forEach((r) => { F.go(app, r); const b = Array.from(app.$('pgBody').querySelectorAll('button[onclick]')).filter((x) => /calc/.test(x.getAttribute('onclick')))[0]; if (b) app.click(b); W.WTS_reportSnapshot && W.WTS_reportSnapshot(); app.flush(3000); });
      F.go(app, 'home'); let rows = T(app.findAll('#wtsJobDash .v5-dash-row')); const n = S.dashModel().pages.length; assert.ok(n >= 5, n + ' pages with results'); const P = app.findAll('#wtsJobDash .v5-dash-row').filter((r) => /^Pages/.test(r.textContent))[0]; assert.strictEqual(P.querySelector('.v5-chips').querySelectorAll(':scope > [data-v5nav]').length, 4); const more = P.querySelector('[data-v5act="pages"]'); assert.strictEqual(more.textContent, (n - 4) + ' more ▾'); app.click(more); assert.ok(!P.querySelector('[data-v5act="pages"]')); assert.strictEqual(P.querySelectorAll('[data-v5nav]').length, n); assert.strictEqual(P.querySelector('.v5-chips .v5-chips').hidden, false);
      assert.ok(!rows.some((r) => /^Inputs changed/.test(r))); W.WTS_baseConditions.patm.set(12); F.go(app, 'home'); rows = T(app.findAll('#wtsJobDash .v5-dash-row')); assert.ok(rows.some((r) => /^Inputs changed⚠ /.test(r)), rows.join(' / ')); W.WTS_baseConditions.patm.set(null);
    },
  },
  {
    name: 'UD4 the search box finds the fields of the open page by label and heading, goes to the one that is picked, and lists every command of the header',
    wp: WP,
    run(app, assert) {
      app.flush(5); const W = app.win, S = W.WTS_shell; F.go(app, 'aga3'); S.openPalette('static'); let hit = Array.from(S.search('static')).filter((x) => x.kind === 'field'); assert.strictEqual(hit[0].label, 'Static Pressure · Operating Conditions'); app.key('wtsPalIn', 'Enter'); app.flush(10); assert.strictEqual(W.document.activeElement.id, 'a_Ps'); assert.ok(app.$('a_Ps').classList.contains('wts-ring'));
      app.$('a_Ps').dispatchEvent(new W.PointerEvent('pointerdown', { bubbles: true })); assert.ok(!app.$('a_Ps').classList.contains('wts-ring'));
      S.openPalette(); const ids = Array.from(S.search('')).filter((x) => x.kind === 'action').map((x) => x.id.slice(7)); W.WTS_header.table().forEach((c) => assert.ok(ids.includes(c.id), c.id)); assert.ok(!Array.from(S.search('')).some((x) => x.kind === 'field'), 'fields come with the first letter'); S.closePalette();
      // fields in tabs of the kit name their tab
      const f = F.frame(app); W.WTS_panes(f.root, { key: 'kit', host: f.bar, label: 'Views', tabs: [{ id: 'fluid', label: 'Fluid and heat' }, { id: 'well', label: 'Well line' }, { id: 'flare', label: 'Flare line' }] });
      S.openPalette('roughness'); hit = Array.from(S.search('roughness')).filter((x) => x.kind === 'field')[0]; assert.match(hit.label, / · (Fluid and heat|Well line|Flare line)$/); const el = () => W.document.activeElement; hit.run(); assert.ok(!el().closest('.wts-pane-off') && /INPUT|SELECT/.test(el().tagName)); S.closePalette(true);
      F.go(app, 'home'); S.openPalette('static'); assert.ok(!Array.from(S.search('static')).some((x) => x.kind === 'field'), 'fields of the open page only'); S.closePalette();
    },
  },
  {
    name: 'UD5 the line about the new header comes once per device, says where the menu is, and "Show me" opens the help',
    wp: WP,
    run(app, assert) {
      app.flush(5); const W = app.win, H = W.WTS_header, line = () => T(app.findAll('#pgNote .pg-note-t'))[0] || ''; F.go(app, 'aga3'); assert.ok(H.hint()); assert.match(line(), /one line at the top\. The small icon beside the logo hides the menu\. Ctrl\+K/); assert.strictEqual(app.storage.getItem('wtspref_ui63_hint'), '1'); F.go(app, 'choke'); assert.match(line(), /one line at the top/, 'it stays until it is closed'); assert.ok(!H.hint(), 'once');
      app.click(Array.from(app.findAll('#pgNote button')).filter((b) => b.textContent === 'Show me')[0]); app.flush(50); assert.strictEqual(line(), ''); assert.ok(app.hook.page() === 'help' || W.WTS_help.dock, 'the help opens');
      app.storage.removeItem('wtspref_ui63_hint'); W.WTS_sidebar.hide(); H.hint(); assert.match(line(), /The menu is behind ☰\./);
    },
  },
];
